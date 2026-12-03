import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getSelectableYears, nextLunch, siteContent } from "@/data/timelineData";
import { listSharedPhotos, sharedPhotosQueryKey } from "@/lib/sharedPhotos";
import PhotoUploader from "./PhotoUploader";

const copy = siteContent.upload;

interface Props {
  /** Lunch the photos belong to. Omit to let the sender pick the year. */
  fixedYear?: number;
}

/** "Adicionar fotografias ao arquivo": open to anyone with the link, no sign-in. */
export default function OpenPhotoUpload({ fixedYear }: Props) {
  const [pickedYear, setPickedYear] = useState(nextLunch.year);
  const year = fixedYear ?? pickedYear;

  // Same query as the galleries; also tells whether photo storage is connected.
  const status = useQuery({
    queryKey: sharedPhotosQueryKey(year),
    queryFn: () => listSharedPhotos(year),
  });

  return (
    <section id={copy.anchorId} className="scroll-mt-28 border-t border-slate-800/80 bg-slate-950">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
        <h2 className="font-serif text-3xl font-semibold text-slate-50 sm:text-4xl">{copy.heading}</h2>
        <p className="mt-4 text-lg leading-relaxed text-slate-400">{copy.intro}</p>

        {fixedYear === undefined && (
          <div className="mt-8">
            <label htmlFor="foto-ano" className="block text-sm font-medium text-slate-300">
              {copy.yearLabel}
            </label>
            <select
              id="foto-ano"
              value={pickedYear}
              onChange={(e) => setPickedYear(Number(e.target.value))}
              className="mt-2 w-full rounded-xl border-2 border-slate-700 bg-slate-950 px-4 py-3 text-lg text-slate-50 focus:border-archive-emerald focus:outline-none sm:w-60"
            >
              {getSelectableYears().map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-8">
          {/* key: start fresh when the year changes */}
          <PhotoUploader key={year} year={year} enabled={status.data?.enabled ?? true} />
        </div>
      </div>
    </section>
  );
}
