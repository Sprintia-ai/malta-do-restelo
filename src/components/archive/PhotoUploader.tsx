import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Check, ImagePlus, Loader2, RotateCcw, X } from "lucide-react";
import { siteContent } from "@/data/timelineData";
import {
  SHARED_GALLERY_ID,
  SharedPhotoUploadError,
  checkFile,
  isHeic,
  sharedPhotosQueryKey,
  uploadSharedPhoto,
  type SharedPhotoError,
} from "@/lib/sharedPhotos";

const copy = siteContent.sharedPhotos;
const NAME_KEY = "almoco-fotos-nome";

type Status = "ready" | "preparing" | "uploading" | "done" | "error";

interface Item {
  id: string;
  file: File;
  /** Object URL for the thumbnail; null when the browser can't show the format (HEIC off Safari). */
  preview: string | null;
  status: Status;
  progress: number;
  error?: SharedPhotoError;
}

function readName(): string {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeName(name: string) {
  try {
    window.localStorage.setItem(NAME_KEY, name);
  } catch {
    /* storage blocked */
  }
}

const isSafari = () => /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

/** Pick, preview, compress and upload photos for one lunch year. Mobile first. */
export default function PhotoUploader({ year, enabled }: { year: number; enabled: boolean }) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState(readName);
  const [caption, setCaption] = useState("");
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);

  // Free thumbnails when leaving the page.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => () => itemsRef.current.forEach((i) => i.preview && URL.revokeObjectURL(i.preview)), []);

  const update = (id: string, patch: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const addFiles = (files: FileList | File[]) => {
    const added: Item[] = [];
    const bad: string[] = [];
    for (const file of Array.from(files)) {
      const err = checkFile(file);
      if (err) {
        bad.push(`${file.name}: ${copy.errors[err]}`);
        continue;
      }
      added.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        preview: isHeic(file) && !isSafari() ? null : URL.createObjectURL(file),
        status: "ready",
        progress: 0,
      });
    }
    setRejected(bad);
    if (added.length > 0) {
      setFinished(false);
      setItems((list) => [...list.filter((i) => i.status !== "done"), ...added]);
    }
  };

  const removeItem = (id: string) =>
    setItems((list) => {
      const item = list.find((i) => i.id === id);
      if (item?.preview) URL.revokeObjectURL(item.preview);
      return list.filter((i) => i.id !== id);
    });

  const pending = items.filter((i) => i.status === "ready" || i.status === "error");
  const doneCount = items.filter((i) => i.status === "done").length;
  const failedCount = items.filter((i) => i.status === "error").length;
  const overall =
    items.length === 0
      ? 0
      : Math.round(
          items.reduce((sum, i) => sum + (i.status === "done" ? 100 : i.status === "uploading" ? i.progress : 0), 0) /
            items.length,
        );

  const send = async () => {
    if (pending.length === 0 || running) return;
    writeName(name.trim());
    setRunning(true);
    setFinished(false);

    // One at a time: kinder to mobile data and to the phone's memory.
    for (const item of pending) {
      update(item.id, { status: "preparing", progress: 0, error: undefined });
      try {
        await uploadSharedPhoto(item.file, {
          year,
          name: name.trim(),
          caption: caption.trim(),
          onProgress: (p) => update(item.id, { status: "uploading", progress: p }),
        });
        update(item.id, { status: "done", progress: 100 });
      } catch (err) {
        const code = err instanceof SharedPhotoUploadError ? err.code : "upload-failed";
        update(item.id, { status: "error", error: code });
      }
    }

    setRunning(false);
    setFinished(true);
    queryClient.invalidateQueries({ queryKey: sharedPhotosQueryKey(year) });
  };

  const startOver = () => {
    items.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
    setItems([]);
    setCaption("");
    setFinished(false);
    setRejected([]);
  };

  /* -------------------------------------------------- success screen */
  if (finished && items.length > 0 && failedCount === 0) {
    return (
      <div className="rounded-2xl border border-archive-emerald/50 bg-archive-emerald/10 p-6 text-center sm:p-10" role="status">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-archive-emerald text-archive-night">
          <Check className="h-8 w-8" aria-hidden />
        </span>
        <h2 className="mt-5 font-serif text-3xl font-semibold text-slate-50">{copy.successTitle}</h2>
        <p className="mt-2 text-lg text-slate-300">{copy.successBody(year)}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to={`/almoco/${year}#${SHARED_GALLERY_ID}`}
            className="inline-flex items-center justify-center rounded-xl bg-archive-emerald px-6 py-3.5 text-base font-semibold text-archive-night transition-colors hover:bg-archive-emerald-soft"
          >
            {copy.viewGallery(year)}
          </Link>
          <button
            type="button"
            onClick={startOver}
            className="inline-flex items-center justify-center rounded-xl border-2 border-slate-700 px-6 py-3 text-base font-medium text-slate-200 transition-colors hover:border-slate-500"
          >
            {copy.sendMore}
          </button>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------- picker + form */
  return (
    <div className="space-y-6">
      {!enabled && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-amber-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          {copy.notEnabled}
        </p>
      )}

      {/* Drop zone / picker. On phones the input opens the camera or the photo gallery. */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!running) addFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border-2 border-dashed transition-colors ${
          dragging ? "border-archive-emerald bg-archive-emerald/10" : "border-slate-700 bg-slate-900/40"
        }`}
      >
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={running}
          className="flex w-full flex-col items-center gap-3 px-6 py-10 text-center disabled:opacity-60 sm:py-14"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-archive-emerald text-archive-night">
            <ImagePlus className="h-8 w-8" aria-hidden />
          </span>
          <span className="font-serif text-2xl font-semibold text-slate-50">
            {dragging ? copy.dropActive : (
              <>
                <span className="sm:hidden">{copy.pickTitle}</span>
                <span className="hidden sm:inline">{copy.pickTitleDesktop}</span>
              </>
            )}
          </span>
          <span className="max-w-md text-sm text-slate-400">{copy.pickHint}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = ""; // allow picking the same file again
          }}
        />
      </div>

      {rejected.length > 0 && (
        <ul className="space-y-1 text-sm text-red-300" role="alert">
          {rejected.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <>
          <p className="text-sm font-medium text-slate-300">{copy.selected(items.length)}</p>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
            {items.map((item) => (
              <li key={item.id} className="relative aspect-square overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                {item.preview ? (
                  <img src={item.preview} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-slate-500">
                    {item.file.name}
                  </span>
                )}

                {/* status overlay */}
                {item.status !== "ready" && (
                  <span
                    className={`absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
                      item.status === "done"
                        ? "bg-archive-night/50 text-archive-emerald"
                        : item.status === "error"
                          ? "bg-red-950/80 text-red-200"
                          : "bg-archive-night/60 text-slate-100"
                    }`}
                  >
                    {item.status === "done" && <Check className="h-7 w-7" aria-hidden />}
                    {item.status === "error" && <AlertCircle className="h-6 w-6" aria-hidden />}
                    {(item.status === "preparing" || item.status === "uploading") && (
                      <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
                    )}
                    <span className="px-1 text-center">
                      {item.status === "preparing"
                        ? copy.preparing
                        : item.status === "uploading"
                          ? `${copy.uploading} ${Math.round(item.progress)}%`
                          : item.status === "done"
                            ? copy.done
                            : item.error
                              ? copy.errors[item.error]
                              : copy.failed}
                    </span>
                  </span>
                )}

                {(item.status === "ready" || item.status === "error") && !running && (
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={copy.remove(item.file.name)}
                    className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-archive-night/80 text-slate-100 transition-colors hover:bg-red-600"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="foto-nome" className="block text-sm font-medium text-slate-300">
                {copy.nameLabel}
              </label>
              <input
                id="foto-nome"
                type="text"
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.namePlaceholder}
                autoComplete="name"
                disabled={running}
                className="mt-2 w-full rounded-xl border-2 border-slate-700 bg-slate-950 px-4 py-3 text-lg text-slate-50 placeholder:text-slate-600 focus:border-archive-emerald focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="foto-legenda" className="block text-sm font-medium text-slate-300">
                {copy.captionLabel}
              </label>
              <input
                id="foto-legenda"
                type="text"
                value={caption}
                maxLength={280}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={copy.captionPlaceholder}
                disabled={running}
                className="mt-2 w-full rounded-xl border-2 border-slate-700 bg-slate-950 px-4 py-3 text-lg text-slate-50 placeholder:text-slate-600 focus:border-archive-emerald focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-slate-500">{copy.captionHint}</p>
            </div>
          </div>

          {(running || doneCount > 0) && (
            <div>
              <div
                className="h-3 overflow-hidden rounded-full bg-slate-800"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={overall}
              >
                <div className="h-full rounded-full bg-archive-emerald transition-all duration-300" style={{ width: `${overall}%` }} />
              </div>
              {running && (
                <p className="mt-2 text-sm text-slate-400" aria-live="polite">
                  {copy.sending(Math.min(doneCount + 1, items.length), items.length)}
                </p>
              )}
            </div>
          )}

          {finished && failedCount > 0 && (
            <p className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-200" role="alert">
              {copy.partialBody(doneCount, failedCount)}
            </p>
          )}

          <button
            type="button"
            onClick={send}
            disabled={running || pending.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-archive-emerald px-6 py-4 text-lg font-semibold text-archive-night transition-colors hover:bg-archive-emerald-soft disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {running ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            ) : failedCount > 0 && finished ? (
              <RotateCcw className="h-5 w-5" aria-hidden />
            ) : null}
            {running
              ? copy.sending(Math.min(doneCount + 1, items.length), items.length)
              : failedCount > 0 && finished
                ? copy.retry
                : copy.send(pending.length)}
          </button>
        </>
      )}
    </div>
  );
}
