/**
 * Photos sent by the group for one lunch year, stored in Vercel Blob.
 *
 *   GET  /api/photos?year=2026  → { photos: SharedPhoto[] }, oldest first
 *   POST /api/photos            → saves who sent a photo and its caption
 *        { year, url, name?, caption? }
 *
 * Layout in the Blob store:
 *   fotos/<year>/<file>.jpg             the image (uploaded by the browser, see api/upload.ts)
 *   fotos-meta/<year>/<file>.jpg.json   { name, caption, year, uploadedAt }
 *
 * A photo whose metadata failed to save still appears, just without name/caption.
 */

import { head, list, put } from "@vercel/blob";

const FOUNDING_YEAR = 1964;

// Always the store behind BLOB_READ_WRITE_TOKEN — the one api/upload.ts uploads to.
// Without this the SDK prefers BLOB_STORE_ID (OIDC), which can point at another store.
const token = () => process.env.BLOB_READ_WRITE_TOKEN;
const MAX_NAME = 80;
const MAX_CAPTION = 280;

interface PhotoMeta {
  name: string | null;
  caption: string | null;
  year: number;
  uploadedAt: string;
}

interface SharedPhoto {
  url: string;
  pathname: string;
  uploadedAt: string;
  size: number;
  name: string | null;
  caption: string | null;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function parseYear(value: unknown): number | null {
  const year = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(year)) return null;
  if (year < FOUNDING_YEAR || year > new Date().getFullYear() + 1) return null;
  return year;
}

/** Trim, collapse spaces, strip control characters, cap the length; empty → null. */
function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return text.length > 0 ? text : null;
}

const metaPath = (imagePathname: string) => imagePathname.replace(/^fotos\//, "fotos-meta/") + ".json";

async function listAll(prefix: string) {
  const blobs: Awaited<ReturnType<typeof list>>["blobs"] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, cursor, limit: 1000, token: token() });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return blobs;
}

export async function GET(request: Request): Promise<Response> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ error: "not-configured", photos: [] }, 503);

  const year = parseYear(new URL(request.url).searchParams.get("year"));
  if (year === null) return json({ error: "invalid-year" }, 400);

  try {
    const [images, metas] = await Promise.all([listAll(`fotos/${year}/`), listAll(`fotos-meta/${year}/`)]);
    const metaUrlByPath = new Map(metas.map((m) => [m.pathname, m.url]));

    const photos: SharedPhoto[] = await Promise.all(
      images.map(async (img) => {
        let meta: Partial<PhotoMeta> = {};
        const url = metaUrlByPath.get(metaPath(img.pathname));
        if (url) {
          try {
            const res = await fetch(url);
            if (res.ok) meta = (await res.json()) as PhotoMeta;
          } catch {
            /* show the photo without its caption */
          }
        }
        return {
          url: img.url,
          pathname: img.pathname,
          uploadedAt: new Date(img.uploadedAt).toISOString(),
          size: img.size,
          name: meta.name ?? null,
          caption: meta.caption ?? null,
        };
      }),
    );

    photos.sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt));
    return json({ photos });
  } catch {
    return json({ error: "list-failed" }, 500);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ error: "not-configured" }, 503);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "bad-request" }, 400);
  }

  const year = parseYear(body.year);
  if (year === null) return json({ error: "invalid-year" }, 400);
  if (typeof body.url !== "string") return json({ error: "bad-request" }, 400);

  // The photo must really be in our store, in that year's folder.
  let pathname: string;
  try {
    const blob = await head(body.url, { token: token() });
    pathname = blob.pathname;
  } catch {
    return json({ error: "photo-not-found" }, 404);
  }
  if (!pathname.startsWith(`fotos/${year}/`)) return json({ error: "invalid-path" }, 400);

  const meta: PhotoMeta = {
    name: cleanText(body.name, MAX_NAME),
    caption: cleanText(body.caption, MAX_CAPTION),
    year,
    uploadedAt: new Date().toISOString(),
  };

  try {
    await put(metaPath(pathname), JSON.stringify(meta), {
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
      token: token(),
    });
  } catch {
    return json({ error: "save-failed" }, 500);
  }

  return json({ ok: true, pathname });
}
