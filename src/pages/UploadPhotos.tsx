import { useQuery } from "@tanstack/react-query";
import PageHeader from "@/components/archive/PageHeader";
import PhotoUploader from "@/components/archive/PhotoUploader";
import SharedPhotoGallery from "@/components/archive/SharedPhotoGallery";
import { formatLunchDate } from "@/lib/calendar";
import { nextLunch, siteContent } from "@/data/timelineData";
import { listSharedPhotos, sharedPhotosQueryKey } from "@/lib/sharedPhotos";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

const copy = siteContent.sharedPhotos;

/** /enviar-fotos — the group sends photos of this year's lunch from their phones. */
export default function UploadPhotos() {
  const { year, date, venue } = nextLunch;
  useDocumentTitle(copy.pageTitle(year));

  // Same query as the gallery below; also tells us whether storage is connected.
  const status = useQuery({
    queryKey: sharedPhotosQueryKey(year),
    queryFn: () => listSharedPhotos(year),
  });

  return (
    <>
      <PageHeader
        title={copy.heading}
        intro={
          <>
            {copy.intro(year)}
            {date && (
              <span className="mt-3 block text-base text-slate-500 first-letter:uppercase">
                {formatLunchDate(date)}
                {venue && <> · {venue}</>}
              </span>
            )}
          </>
        }
      />

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <PhotoUploader year={year} enabled={status.data?.enabled ?? true} />
      </section>

      <div className="border-t border-slate-800/80">
        <SharedPhotoGallery year={year} />
      </div>
    </>
  );
}
