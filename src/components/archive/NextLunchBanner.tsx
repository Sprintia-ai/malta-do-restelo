import { Link } from "react-router-dom";
import { CalendarDays, Clock, MapPin } from "lucide-react";
import { formatPollDay, nextLunch, siteContent } from "@/data/timelineData";
import Countdown from "./Countdown";

const copy = siteContent.nextLunchPage;

/** Home band for the next lunch: date and place in large type, plus a countdown once a date is set. */
export default function NextLunchBanner() {
  const { year, date, venue, address, mapUrl } = nextLunch;
  const day = date ? formatPollDay(date.slice(0, 10)) : null;
  const time = date ? date.slice(11, 16) : null;

  return (
    <section className="border-y border-archive-emerald/30 bg-gradient-to-b from-archive-emerald/10 to-slate-950">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          {date && (
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-archive-emerald">
              {copy.homeBannerEyebrow}
            </p>
          )}
          <h2 className="mt-2 font-serif text-3xl font-semibold text-slate-50 sm:text-4xl">
            {copy.homeBannerHeading(year)}
          </h2>

          <dl className="mt-8 space-y-5">
            <div className="flex items-start gap-4">
              <CalendarDays className="mt-1 h-7 w-7 shrink-0 text-archive-emerald" aria-hidden />
              <div>
                <dt className="sr-only">{copy.whenLabel}</dt>
                <dd className="font-serif text-2xl font-semibold text-slate-50 first-letter:uppercase sm:text-3xl">
                  {day ?? copy.dateTbd}
                </dd>
                {time && (
                  <dd className="mt-1 flex items-center gap-2 text-lg text-slate-300">
                    <Clock className="h-4 w-4 text-archive-emerald" aria-hidden />
                    {time}
                  </dd>
                )}
              </div>
            </div>

            {venue && (
              <div className="flex items-start gap-4">
                <MapPin className="mt-1 h-7 w-7 shrink-0 text-archive-emerald" aria-hidden />
                <div>
                  <dt className="sr-only">{copy.whereLabel}</dt>
                  <dd className="font-serif text-2xl font-semibold text-slate-50 sm:text-3xl">{venue}</dd>
                  {address && <dd className="mt-1 text-lg text-slate-300">{address}</dd>}
                  {mapUrl && (
                    <dd className="mt-2">
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-archive-emerald underline decoration-archive-emerald/40 underline-offset-4 hover:text-archive-emerald-soft"
                      >
                        {copy.openMap}
                      </a>
                    </dd>
                  )}
                </div>
              </div>
            )}
          </dl>

          <Link
            to="/proximo-almoco"
            className="mt-8 inline-flex rounded-md bg-archive-emerald px-5 py-2.5 text-sm font-semibold text-archive-night transition-colors hover:bg-archive-emerald-soft"
          >
            {copy.homeBannerLink}
          </Link>
        </div>
        {date && <Countdown date={date} size="md" />}
      </div>
    </section>
  );
}
