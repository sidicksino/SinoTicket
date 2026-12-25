# SinoTicket Admin Dashboard Guide

This document describes the architecture, setup, and technology choices for the SinoTicket Admin Web Portal.

## 1. Project Overview

The Admin Dashboard is a sophisticated web portal for SinoTicket administrators and organisers to manage the core entities of the platform: Events, Venues, Sections, Seats, and Users.

**Relationship to Backend:**
It talks to the Convex backend in `/convex` (URL in `VITE_CONVEX_URL`). The backend checks every request: an admin reaches everything, an organiser only their own events and venues (`requireStaff`, `requireEventOwner`, `requireVenueOwner` in `convex/lib.ts`).

## 2. Tech Stack

React 19, Vite, Tailwind CSS 4, Clerk (sign-in), Convex (data), React Router and Lucide icons; three.js for the 3D and Remotion for the film. The chart and the seat plan are drawn by hand, without a chart library.

The look follows `docs/DESIGN.md`: one black ink on coloured paper, one paper per kind of event. Colours and breakpoints are in `src/index.css`. Use the named breakpoints (`room:`, `desk:`) instead of `px` ones: Tailwind cannot sort `px` and `rem` breakpoints together.

## 3. Directory Structure

```
src/
├── main.tsx        # Themes, languages, the site at / and the dashboard at /admin
├── App.tsx         # The dashboard: sign-in, the role check and its pages
├── pages/          # One file per page; publicTexts.ts and landingTexts.ts hold the public words
├── components/     # Frame, seat plan, chart, tickets; events/ has the event sheet and form,
│                   # landing/ the sections of the landing page
├── components/ui/  # Buttons, fields, dialogs, tables, posters, prints
├── three/          # 3D scenes: kit.ts (shared), journey.ts (landing page), pass.ts (sign-in)
├── film/           # The Remotion film
├── lib/            # Live data, calls to Convex, dates and money, error reports (sentry.ts)
├── brand/          # Printing photos in one ink, poster titles
├── assets/         # Fonts, prints and 3D pictures, copied from the mobile app
└── i18n/locales/   # Texts in French and English
```

## 4. Setup & Running Locally

The dashboard talks to the Convex backend in `/convex`; there is no separate server to start. Make sure `npx convex dev` is running at the repo root (or that the deployment is already up).

### Environment Requirements
You need Node.js `v18+` installed.

Create `admin-dashboard/.env`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_CONVEX_URL=https://<your-deployment>.convex.cloud   # same value as EXPO_PUBLIC_CONVEX_URL in the root .env.local
VITE_SENTRY_DSN=https://...   # optional: error reports, see lib/sentry.ts
```

On Vercel, add the first two in the project settings. `VITE_SENTRY_DSN` comes from `.env.production`, which is in git because it is no secret. `SENTRY_AUTH_TOKEN` (a secret) is optional, for error reports that name our own lines of code.

### Commands

**1. Install Dependencies**
```bash
cd admin-dashboard
npm install
```

**2. Start the Development Server**
```bash
npm run dev
```
The site opens on `http://localhost:5173`, the dashboard on `http://localhost:5173/admin`.

### Who can sign in
Clerk users whose `publicMetadata.role` is `Admin` or `Organiser`. The dashboard asks Convex (`users.refresh`), which asks Clerk, before it shows any page. Organisers have no People page. Admins add them there.

## 5. The Landing Page

- **Two routers.** The dashboard has its own router with `basename="/admin"`, so `/events` inside it means `/admin/events`. A link from the site to the dashboard, or back, is a plain `<a>`. Old addresses such as `/events` are sent on to `/admin/events`.
- **3D.** `three/journey.ts` draws on one canvas that stays in place while the sections scroll under it. One unit is one CSS pixel, so objects stand where the page keeps room for them. It loads after the page. Without WebGL there are pictures instead, and with "reduce motion" nothing swings.
- **The strip of tickets** at the top is `three/strip.ts`. The paper stands still and the print runs along it. Its events are the examples from `film/words.ts`. After a visible change to it, renew the picture for browsers without 3D: `assets/3d/hero/strip.webp`, the canvas alone at 1440 × 900 on a transparent ground.
- **What's on** shows the real upcoming events from Convex, without an account.
- **Store buttons** appear when you fill in `STORES` in `lib/places.ts`. Until then the page says that the app is a test version and offers an e-mail address.
- **The film** (`film/`) plays in the page and can be saved as a video with `npm run film`. That needs Chrome; Remotion downloads its own the first time. Remotion is free for individuals and companies of up to three people; a larger company needs a [licence](https://remotion.dev/license).

## 6. Data Access Pattern

```ts
import { api, call, convex } from "../lib/api";

const data = await call(convex.query(api.venues.list, {}));
if (data.success) setVenues(data.venues);

const saved = await call(convex.mutation(api.venues.add, { name, location, capacity }));
if (!saved.success) setError(saved.message);
```

**What people have bought stays.** The server refuses to delete an event with sold tickets, and the venue, sections or seats they are for. The pages know this beforehand: `<Confirm stays={reason}>` shows why, with only a button to close, and the event form locks the venue and the sections of tickets already sold. The reasons are in `lib/refusals.ts`, a copy of `SOLD` in `convex/rules.ts`, because the dashboard is built without that folder. `npm test` in the project root compares the two and checks that each has a translation.

Event images: `files.generateUploadUrl` → `POST` the file to that URL → `files.getUrl` returns the public image URL. The full list of backend functions is in [ARCHITECTURE.md §5.3](../ARCHITECTURE.md#53-functions).
