/**
 * Smaller copies of the photos the group sends (Vercel Blob), made by Vercel's image
 * optimizer (/_vercel/image, configured under "images" in vercel.json). A phone then
 * downloads a ~640 px WebP/AVIF for the grid instead of the 2560 px JPEG original.
 *
 * Only Blob URLs go through it; the site's own photos and local dev keep the original.
 */

/** Must match "images.sizes" in vercel.json, or the optimizer refuses the request. */
const WIDTHS = [384, 640, 1080, 1920] as const;
const QUALITY = 75;

const isBlobUrl = (src: string) => /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(src);

const optimizerAvailable = () =>
  import.meta.env.PROD && typeof window !== "undefined" && !/^(localhost|127\.|\[::1\])/.test(window.location.hostname);

const optimizedUrl = (src: string, width: number) =>
  `/_vercel/image?url=${encodeURIComponent(src)}&w=${width}&q=${QUALITY}`;

export interface ResponsiveImage {
  src: string;
  srcSet?: string;
}

/**
 * src + srcSet for an <img>. Pass `sizes` on the <img> so the browser picks the right width.
 * `fallbackWidth` is the src used by browsers that ignore srcSet.
 */
export function responsiveImage(src: string, fallbackWidth = 1080): ResponsiveImage {
  if (!isBlobUrl(src) || !optimizerAvailable()) return { src };
  return {
    src: optimizedUrl(src, fallbackWidth),
    srcSet: WIDTHS.map((w) => `${optimizedUrl(src, w)} ${w}w`).join(", "),
  };
}

/**
 * onError for an <img> using responsiveImage: if the optimizer fails (not set up,
 * quota reached…), load the original photo instead of showing a broken image.
 */
export function fallBackToOriginal(original: string) {
  return (e: { currentTarget: HTMLImageElement }) => {
    const img = e.currentTarget;
    if (img.dataset.fallback) return;
    img.dataset.fallback = "1";
    img.removeAttribute("srcset");
    img.src = original;
  };
}
