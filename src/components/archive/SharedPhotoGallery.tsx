import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, Loader2 } from "lucide-react";
import { siteContent } from "@/data/timelineData";
import { SHARED_GALLERY_ID, listSharedPhotos, sharedPhotosQueryKey } from "@/lib/sharedPhotos";
import PhotoGrid from "./PhotoGrid";

const copy = siteContent.sharedPhotos;


interface Props {
  year: number;
  /** Show the "Adicionar Fotografias" button (the year that takes uploads). */
  showAddButton?: boolean;
}

/** Photos the group sent from their phones for one lunch, in the site's photo grid + lightbox. */
export default function SharedPhotoGallery({ year, showAddButton = false }: Props) {
  const query = useQuery({
    queryKey: sharedPhotosQueryKey(year),
    queryFn: () => listSharedPhotos(year),
    refetchInterval: 60_000, // new photos keep arriving during the lunch
  });

  const { hash } = useLocation();
  const loaded = query.isSuccess;
  useEffect(() => {
    if (loaded && hash === `#${SHARED_GALLERY_ID}`) {
      document.getElementById(SHARED_GALLERY_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loaded, hash]);

  const photos = (query.data?.photos ?? []).map((p) => ({
    key: p.pathname,
    src: p.url,
    alt: p.caption ?? copy.photoAlt(p.name),
    caption: p.caption ?? undefined,
    meta: p.name ? copy.sentBy(p.name) : undefined,
  }));

  // Years without uploads and no button: show nothing at all.
  if (!showAddButton && photos.length === 0) return null;

  return (
    <section id={SHARED_GALLERY_ID} className="mx-auto max-w-6xl scroll-mt-28 px-4 py-16 sm:px-6">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-serif text-3xl font-semibold text-slate-50">{copy.galleryHeading}</h2>
          <p className="mt-2 text-slate-400">{copy.galleryIntro}</p>
        </div>
        {showAddButton && (
          <Link
            to="/enviar-fotos"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-archive-emerald px-6 py-3.5 text-base font-semibold text-archive-night transition-colors hover:bg-archive-emerald-soft"
          >
            <ImagePlus className="h-5 w-5" aria-hidden />
            {copy.addButton}
          </Link>
        )}
      </div>

      {query.isLoading ? (
        <p className="flex items-center gap-2 text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {copy.galleryLoading}
        </p>
      ) : query.isError ? (
        <p className="text-slate-500">{copy.galleryError}</p>
      ) : (
        <PhotoGrid photos={photos} emptyText={copy.galleryEmpty} />
      )}
    </section>
  );
}
