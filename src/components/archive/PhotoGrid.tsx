import { useState } from "react";
import { siteContent } from "@/data/timelineData";
import { fallBackToOriginal, responsiveImage } from "@/lib/optimizedImage";
import Lightbox, { type LightboxPhoto } from "./Lightbox";

interface Props {
  photos: LightboxPhoto[];
  emptyText?: string;
}

/** Masonry grid of photos (two columns even on phones); each opens in the lightbox. */
export default function PhotoGrid({ photos, emptyText }: Props) {
  const [open, setOpen] = useState<number | null>(null);

  if (photos.length === 0) {
    return emptyText ? <p className="text-slate-500">{emptyText}</p> : null;
  }

  return (
    <>
      <ul className="columns-2 gap-2.5 sm:gap-4 lg:columns-3 [&>li]:mb-2.5 sm:[&>li]:mb-4">
        {photos.map((photo, i) => {
          const img = responsiveImage(photo.src, 640);
          return (
          <li key={photo.key} className="break-inside-avoid">
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={siteContent.a11y.openPhoto(photo.alt)}
              className="group block w-full text-left"
            >
              <span className="photo-grain relative block overflow-hidden rounded-sm border border-slate-800 bg-slate-900">
                <img
                  src={img.src}
                  srcSet={img.srcSet}
                  sizes="(min-width: 1024px) 380px, 50vw"
                  onError={img.srcSet ? fallBackToOriginal(photo.src) : undefined}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="w-full object-cover transition-transform duration-500 ease-out sm:group-hover:scale-[1.02]"
                />
              </span>
              {(photo.caption || photo.meta) && (
                <span className="mt-1.5 block sm:mt-2">
                  {photo.caption && (
                    <span className="line-clamp-3 block font-serif text-xs italic leading-snug text-slate-300 sm:line-clamp-none sm:text-sm transition-colors group-hover:text-slate-100">
                      {photo.caption}
                    </span>
                  )}
                  {photo.meta && <span className="block truncate text-[11px] text-slate-500 sm:text-xs">{photo.meta}</span>}
                </span>
              )}
            </button>
          </li>
          );
        })}
      </ul>

      <Lightbox photos={photos} index={open} onClose={() => setOpen(null)} onIndexChange={setOpen} />
    </>
  );
}
