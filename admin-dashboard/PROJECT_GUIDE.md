# SinoTicket Admin Dashboard Guide

This document describes the architecture, setup, and technology choices for the SinoTicket Admin Web Portal.

## 1. Project Overview

The Admin Dashboard is a sophisticated web portal intended for SinoTicket administrators to manage the core entities of the platform: Events, Venues, Sections, Seats, and Users.

**Relationship to Backend:**
It talks to the Convex backend in `/convex` (URL in `VITE_CONVEX_URL`). Operations modifying data are checked by `requireAdmin` on the backend, so they require a signed-in Clerk user with the Admin role.

## 2. Tech Stack

React 19, Vite, Tailwind CSS 4, Clerk (sign-in), Convex (data), React Router and Lucide icons. The chart and the seat plan are drawn by hand, without a chart library.

The look follows `docs/DESIGN.md`: one black ink on coloured paper, one paper per kind of event. Colours and breakpoints are in `src/index.css`. Use the named breakpoints (`room:`, `desk:`) instead of `px` ones: Tailwind cannot sort `px` and `rem` breakpoints together.

## 3. Directory Structure

```
src/
├── main.tsx        # Themes, languages and the public pages (no sign-in, no Convex)
├── App.tsx         # Sign-in, the admin check and all other pages
├── pages/          # One file per page; publicTexts.ts holds help, privacy and terms
├── components/     # Frame, seat plan, chart, tickets; events/ has the event sheet and form
├── components/ui/  # Buttons, fields, dialogs, tables, posters, prints
├── lib/            # Live data, calls to Convex, dates and money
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
```

On Vercel, add the same two variables in the project settings.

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
The dashboard typically opens on `http://localhost:5173`.

### Who can sign in
Only Clerk users whose `publicMetadata.role` is `Admin`. The dashboard waits until Convex confirms the role before showing any page.

## 5. Data Access Pattern

```ts
import { api, call, convex } from "../lib/api";

const data = await call(convex.query(api.venues.list, {}));
if (data.success) setVenues(data.venues);

const saved = await call(convex.mutation(api.venues.add, { name, location, capacity }));
if (!saved.success) setError(saved.message);
```

Event images: `files.generateUploadUrl` → `POST` the file to that URL → `files.getUrl` returns the public image URL. The full list of backend functions is in [ARCHITECTURE.md §5.3](../ARCHITECTURE.md#53-functions).
