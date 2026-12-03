/**
 * POST /api/upload — issues short-lived Vercel Blob client tokens so the browser
 * can send a photo straight to Blob storage (no 4.5 MB function body limit).
 *
 * Rules enforced here, server side:
 *  - path must be fotos/<year>/<file>, with a plausible lunch year
 *  - images only (JPG, PNG, WEBP, HEIC/HEIF), at most 10 MB each
 *
 * Needs BLOB_READ_WRITE_TOKEN, which Vercel adds when a Blob store is connected
 * to the project (Storage → Blob → Connect Project).
 */

import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const FOUNDING_YEAR = 1964;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function isAllowedPath(pathname: string): boolean {
  const match = /^fotos\/(\d{4})\/[a-z0-9][a-z0-9._-]{0,120}$/.exec(pathname);
  if (!match) return false;
  const year = Number(match[1]);
  return year >= FOUNDING_YEAR && year <= new Date().getFullYear() + 1;
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return json({ error: "not-configured" }, 503);
  }

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return json({ error: "bad-request" }, 400);
  }

  try {
    const result = await handleUpload({
      token: process.env.BLOB_READ_WRITE_TOKEN,
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!isAllowedPath(pathname)) throw new Error("invalid-path");
        return {
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
          cacheControlMaxAge: 60 * 60 * 24 * 365,
        };
      },
      // Metadata is saved by the browser via POST /api/photos right after the upload,
      // so the photo shows up at once; nothing to do in this webhook.
      onUploadCompleted: async () => undefined,
    });
    return json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "upload-failed";
    return json({ error: message === "invalid-path" ? message : "upload-failed" }, 400);
  }
}
