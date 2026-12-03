# Crónicas do Almoço de Natal dos Amigos

Digital archive of the annual Christmas lunches of **A Malta do Restelo**, held every year since 1964.

Built with React, Vite, TypeScript, Tailwind CSS and Framer Motion. Supabase (optional) adds member sign-in, photo uploads and RSVPs.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

The site works as a static archive with no further setup.

## Edit the content

All text, years, captions, members and next-lunch details live in one file:

```
src/data/timelineData.ts
```

The lunches (1964, 1982–2012, 2014–2019, 2022–2025) are copied word for word from the group's records: the "Almoços" summary document and the actas. Years with no lunch (2013, 2020, 2021) are listed in `noLunchYears`.

Still to fill in:

- `members` is empty until names are added
- `nextLunch.date` and `venue` for 2026; once `date` is set, the countdown and the "Adicionar ao calendário" button appear

Photos go in `src/assets/` and are referenced from the timeline entries.

## Turn on member features (Supabase)

1. Copy `.env.example` to `.env.local` and fill in your project URL and anon key.
2. Run `supabase/setup.sql` once in the Supabase SQL editor. It creates the private photo bucket and the `rsvps` table, both members-only.
3. In Supabase, turn off public sign-ups and invite members by email.

All Supabase calls are in `src/lib/supabase.ts`.

## Photos from phones (Vercel Blob)

Anyone with the link can send photos of this year's lunch from `/enviar-fotos`. No sign-in: they type their name and an optional caption. Photos are resized in the browser (longest side 2560 px, JPEG; HEIC is converted) and stored in Vercel Blob. They appear in the "Fotografias da Malta" gallery on `/almoco/<year>`.

Setup, once: in the Vercel dashboard, open the project → **Storage** → **Create** → **Blob** (public access), and connect it to the project for all environments. Vercel adds the only variable needed:

| Variable | Where it comes from |
| --- | --- |
| `BLOB_READ_WRITE_TOKEN` | Added automatically when the Blob store is connected. Server-side only. |

Then redeploy. Until the store is connected the upload page says uploads aren't active yet.

API (in `api/`, Vercel functions):

| Route | What it does |
| --- | --- |
| `POST /api/upload` | Gives the browser a short-lived token to upload one photo to `fotos/<year>/` (images only, max 10 MB) |
| `GET /api/photos?year=2026` | Lists the photos of a year with sender name and caption |
| `POST /api/photos` | Saves the sender name and caption of an uploaded photo |

To remove a photo, delete it (and its `fotos-meta/...json` file) in Vercel → Storage → the Blob store → Browser.

`/api/*` only runs on Vercel (or `vercel dev`); with `npm run dev` the upload page loads but sending fails.

## Pages

| Route | Page |
| --- | --- |
| `/` | Home: hero, timeline, next lunch, photo upload |
| `/historico` | Every recorded lunch in order |
| `/arquivo` | All years since 1964, filterable by decade |
| `/fotografias` | Photo wall with full-screen viewer |
| `/membros` | Members |
| `/sobre` | The story of the tradition |
| `/proximo-almoco` | Next lunch: countdown, calendar file, RSVP |
| `/enviar-fotos` | Send photos of this year's lunch from a phone |
| `/almoco/:ano` | One page per year |
| `/auth` | Member sign-in |
