/**
 * Photos the group sends from their phones (Vercel Blob, through /api/upload and
 * /api/photos — see the api/ folder). No sign-in: each sender just types a name.
 *
 * Before uploading, every photo is resized in the browser (longest side 2560 px,
 * JPEG) so it goes up fast over mobile data. HEIC photos are converted to JPEG.
 */

import { upload } from "@vercel/blob/client";

export const sharedPhotosQueryKey = (year: number) => ["shared-photos", year] as const;
/** Anchor of the gallery on /almoco/:year. */
export const SHARED_GALLERY_ID = "fotografias-da-malta";

export interface SharedPhoto {
  url: string;
  pathname: string;
  uploadedAt: string;
  size: number;
  name: string | null;
  caption: string | null;
}

export type SharedPhotoError = "not-configured" | "invalid-type" | "too-large" | "unreadable" | "upload-failed";

export class SharedPhotoUploadError extends Error {
  code: SharedPhotoError;
  constructor(code: SharedPhotoError) {
    super(code);
    this.code = code;
  }
}

/** Largest original we accept from the phone (it is shrunk before upload). */
export const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;
/** Largest file the server stores (see api/upload.ts). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const MAX_SIDE = 2560;
const JPEG_QUALITY = 0.85;

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export const isHeic = (file: File) => /image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);

/** Checks type and size of a picked file; returns an error code or null. */
export function checkFile(file: File): SharedPhotoError | null {
  const typeOk = ACCEPTED_TYPES.includes(file.type.toLowerCase()) || isHeic(file) || /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!typeOk) return "invalid-type";
  if (file.size > MAX_ORIGINAL_BYTES) return "too-large";
  return null;
}

/* ------------------------------------------------------------------ */
/* Compression                                                         */
/* ------------------------------------------------------------------ */

async function decode(file: File): Promise<ImageBitmap> {
  try {
    // Safari decodes HEIC natively; every browser decodes JPG/PNG/WEBP.
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    if (!isHeic(file)) throw new SharedPhotoUploadError("unreadable");
  }
  // HEIC on Chrome/Firefox/Android: convert first (library loaded only when needed).
  const { default: heic2any } = await import("heic2any");
  const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: JPEG_QUALITY });
  const blob = Array.isArray(converted) ? converted[0] : converted;
  return createImageBitmap(blob, { imageOrientation: "from-image" });
}

/** Resizes to at most 2560 px on the longest side and re-encodes as JPEG. */
export async function compressPhoto(file: File): Promise<Blob> {
  const bitmap = await decode(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new SharedPhotoUploadError("unreadable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (!blob) throw new SharedPhotoUploadError("unreadable");

  // Already-small JPEGs can come out bigger; keep the original then.
  if (!isHeic(file) && file.type === "image/jpeg" && file.size <= blob.size) return file;
  return blob;
}

/* ------------------------------------------------------------------ */
/* Upload                                                              */
/* ------------------------------------------------------------------ */

/** "IMG_1234.HEIC" → "img-1234.jpg" */
function jpegName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "");
  const slug = base
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${slug || "fotografia"}.jpg`;
}

interface UploadOptions {
  year: number;
  name: string;
  caption: string;
  /** 0–100, for the upload part only. */
  onProgress?: (percent: number) => void;
}

/** Compresses, uploads and records one photo. Throws SharedPhotoUploadError. */
export async function uploadSharedPhoto(file: File, opts: UploadOptions): Promise<void> {
  const compressed = await compressPhoto(file);
  if (compressed.size > MAX_UPLOAD_BYTES) throw new SharedPhotoUploadError("too-large");

  let url: string;
  try {
    const result = await upload(`fotos/${opts.year}/${Date.now()}-${jpegName(file.name)}`, compressed, {
      access: "public",
      handleUploadUrl: "/api/upload",
      contentType: "image/jpeg",
      multipart: compressed.size > 5 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => opts.onProgress?.(percentage),
    });
    url = result.url;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    throw new SharedPhotoUploadError(/not-configured|503/.test(msg) ? "not-configured" : "upload-failed");
  }

  // Name and caption. If this fails the photo is still in the gallery, so don't fail the upload.
  try {
    await fetch("/api/photos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ year: opts.year, url, name: opts.name, caption: opts.caption }),
    });
  } catch {
    /* ignore */
  }
}

export interface SharedPhotoList {
  photos: SharedPhoto[];
  /** False until a Blob store is connected to the Vercel project. */
  enabled: boolean;
}

/** Every photo sent for a year, oldest first. Throws on a server error. */
export async function listSharedPhotos(year: number): Promise<SharedPhotoList> {
  const res = await fetch(`/api/photos?year=${year}`, { cache: "no-store" });
  if (res.status === 503) return { photos: [], enabled: false };
  if (!res.ok) throw new Error(`list-failed ${res.status}`);
  const data = (await res.json()) as { photos?: SharedPhoto[] };
  return { photos: data.photos ?? [], enabled: true };
}
