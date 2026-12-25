# SinoTicket — Architecture & Implementation Guide

> **Version:** 1.0 | **Stack:** Expo · Convex · Clerk  
> **Last updated:** December 2026

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Repository Structure](#2-repository-structure)
3. [Technology Stack](#3-technology-stack)
4. [Frontend Architecture](#4-frontend-architecture)
   - 4.1 [Expo Router Navigation](#41-expo-router-navigation)
   - 4.2 [Authentication Flow](#42-authentication-flow)
   - 4.3 [Design System](#43-design-system)
   - 4.4 [Data Fetching Layer](#44-data-fetching-layer)
   - 4.5 [Screen Reference](#45-screen-reference)
   - 4.6 [Component Library](#46-component-library)
   - 4.7 [Native Tab Bar](#47-native-tab-bar)
5. [Backend Architecture](#5-backend-architecture)
   - 5.1 [Convex](#51-convex)
   - 5.2 [Data Models](#52-data-models)
   - 5.3 [Functions](#53-functions)
   - 5.4 [Authentication & Roles](#54-authentication--roles)
   - 5.5 [Rules of the Sale](#55-rules-of-the-sale)
6. [Booking Flow (End-to-End)](#6-booking-flow-end-to-end)
7. [Environment Variables](#7-environment-variables)
8. [Skills & Agent Setup](#8-skills--agent-setup)
9. [Known Patterns & Conventions](#9-known-patterns--conventions)

---

## 1. Project Overview

**SinoTicket** is a cross-platform mobile ticketing application targeting events in Chad (and beyond). It lets users:

- Browse and search upcoming events by title, date, and category
- View event details with rich media, description, and venue info
- Select a kind of ticket and specific seats
- Checkout and receive a digital ticket with a QR code
- Manage their ticket wallet directly in the app

The system is split into two codebases inside a single monorepo:

| Layer | Directory | Tech |
|---|---|---|
| Mobile App | `/` (root) | Expo / React Native |
| Backend | `/convex` | Convex (database, functions, file storage, scheduling) |
| Website and Admin Dashboard | `/admin-dashboard` | React + Vite. The landing page is at `/`, the dashboard at `/admin`; the help, privacy and terms pages are public too |

### System Architecture

```mermaid
graph TD
    classDef frontend fill:#3b82f6,stroke:#1e3a8a,stroke-width:2px,color:#fff
    classDef auth fill:#f59e0b,stroke:#b45309,stroke-width:2px,color:#fff
    classDef backend fill:#10b981,stroke:#047857,stroke-width:2px,color:#fff
    classDef db fill:#8b5cf6,stroke:#4c1d95,stroke-width:2px,color:#fff

    subgraph "Frontend Layer"
        A[SinoTicket App<br/>Expo / React Native]:::frontend
        Theme[ThemeContext<br/>Dark/Light]:::frontend
        Cache[SecureStore<br/>Token Cache]:::frontend
    end

    subgraph "Authentication Services"
        C[Clerk Auth<br/>Authentication & MFA]:::auth
        G[Google OAuth]:::auth
    end

    subgraph "Convex (backend)"
        B[Queries, Mutations, Actions<br/>convex/*.ts]:::backend
        MW[Auth helpers<br/>convex/lib.ts]:::backend
        DB[(Convex Database<br/>+ File Storage)]:::db
    end

    A -->|OAuth / OTP SignIn| C
    C -->|SSO Request| G
    A -->|WebSocket: live queries + Clerk JWT| B
    B -->|Verify JWT issuer| C
    B --> MW
    B <-->|Transactions| DB
    Cache -.->|Store Session| A
```

---

## 2. Repository Structure

```
SinoTicket/
├── app/                        # Pages. The file name is the address (Expo Router)
│   ├── _layout.tsx             # Fonts, language, theme, Clerk, Convex, launch film
│   ├── index.tsx               # Decides where to start: home, welcome or onboarding
│   ├── oauth-native-callback.tsx
│   ├── (auth)/                 # Signed out
│   │   ├── onboarding.tsx  welcome.tsx
│   │   └── sign-in.tsx  sign-up.tsx  forgot-password.tsx
│   └── (root)/                 # Signed in
│       ├── (tabs)/             # home.tsx  ticket.tsx  history.tsx  profile.tsx
│       ├── event/[id].tsx      # Event page and choice of ticket
│       ├── seat-selection.tsx  checkout.tsx  success.tsx
│       ├── notifications.tsx  personal-info.tsx
│       └── scanner.tsx         # Admins only
├── components/
│   ├── ui/                     # Building blocks: text, buttons, fields, posters, prints, 3D
│   ├── auth/  event/  home/  profile/  seats/  ticket/
│   └── PassCard.tsx  Intro.tsx  LoadingScreen.tsx  ErrorBoundary.tsx  UserSync.tsx
├── theme/                      # Colours, type sizes, poster setting, the shape of a ticket
├── context/                    # ThemeContext, OnlineContext
├── hooks/                      # Google sign-in, push notifications, tilt, screen brightness…
├── lib/                        # Convex client, session, dates and prices, haptics…
├── i18n/                       # English and French
├── languages/                  # Permission texts of the phone, in both languages
├── assets/                     # 3d/ (rendered objects), prints/ (stand-in photographs), fonts/, icons/
├── design/                     # The scripts that make those assets. See docs/DESIGN.md
├── scripts/iphone.mjs          # `npm run iphone`: puts the app on your own iPhone
├── convex/
│   ├── schema.ts               # Tables + indexes
│   ├── auth.config.ts          # Clerk as the JWT issuer
│   ├── rules.ts                # The rules of the sale, shared with the app
│   ├── lib.ts                  # Helpers: who is asking, and what is on sale
│   ├── events.ts venues.ts sections.ts seats.ts
│   ├── reservations.ts tickets.ts
│   ├── users.ts notifications.ts dashboard.ts files.ts
│   ├── push.ts                 # Expo push notifications (action)
│   ├── crons.ts                # Hourly "mark past events as ended"
│   ├── seed.ts                 # Demo data
│   └── *.test.ts               # Tests of the rules: `npm test`
└── .agents/skills/             # AI agent skill files (Expo skills)
```

---

## 3. Technology Stack

### Frontend
| Package | Version | Purpose |
|---|---|---|
| `expo` / `react-native` | 58 / 0.88 | Cross-platform runtime |
| `expo-router` | 58 | File-based navigation, native tab bar, zoom transition |
| `@clerk/expo` | 4 | Sign-in |
| `react-native-reanimated` + `react-native-worklets` | 4.7 / 0.13 | Motion, on the UI thread |
| `react-native-gesture-handler` | 3.3 | Pulling, turning and swiping tickets |
| `@shopify/react-native-skia` | 2.14 | Prints photographs in one ink, draws tickets |
| `expo-image` | 58 | Pictures and the frames of turning 3D objects |
| `expo-camera` | 58 | Ticket scanner |
| `expo-notifications` | 58 | Push notifications |
| `expo-secure-store` | 58 | Session, language and theme |
| `@react-native-async-storage/async-storage` | 2.2 | Events and tickets for use without a network |
| `i18next` + `react-i18next` | 26 / 17 | English and French |
| `react-native-qrcode-svg`, `react-native-view-shot` | 6 / 6 | The code on a ticket, and saving it as a picture |

Styling is plain `StyleSheet` with the tokens in `theme/`. There is no CSS framework.

### Backend
| Package | Version | Purpose |
|---|---|---|
| `convex` | ^1.50 | Database, server functions, file storage, scheduler, React client |

---

## 4. Frontend Architecture

### 4.1 Expo Router Navigation

The app uses **file-based routing** via Expo Router. The navigation tree:

```
/                      → index.tsx (redirects based on auth)
/(auth)/...            → Sign-in, Sign-up, Onboarding, Forgot PW
/(root)/(tabs)/home    → Home feed
/(root)/(tabs)/ticket  → My Wallet
/(root)/(tabs)/history → History
/(root)/(tabs)/profile → Profile
/(root)/personal-info  → Manage personal profile + avatar
/(root)/event/[id]     → Event detail (dynamic)
/(root)/seat-selection → Seat picker
/(root)/checkout       → Checkout
/(root)/success        → Booking confirmation
```

**Root layout (`app/_layout.tsx`)** wraps everything in:
```
ThemeProvider
  └── ClerkProvider (session in SecureStore, and a resource cache so that it starts without a network)
        └── ConvexProviderWithClerk (sends the Clerk session to Convex)
              └── OnlineProvider (is Convex reachable?)
                    ├── UserSync (creates/refreshes the user's Convex row after sign-in)
                    └── GlobalErrorBoundary
                          └── AppShell (Stack navigator, status bar, launch film)
```

- `useSession()` (`lib/session.ts`) says `"in"`, `"out"` or `"wait"`. `app/(root)/_layout.tsx` sends visitors to the welcome page. Without a network, whoever was signed in last time gets in and finds their saved tickets.
- `app/index.tsx` chooses the first page: onboarding, welcome or home. When the app was opened by tapping "Your ticket is ready", it is the wallet, at that ticket (`tappedTicket()` in `hooks/usePushNotifications.ts`).
- Links into the app open on top of the tabs, so there is always a way back (`unstable_settings.anchor`).

### 4.2 Authentication Flow

Authentication uses **Clerk** with the `@clerk/expo` SDK.

**Sign-up:** Email + password → email verification OTP → session set → `UserSync` creates the user in Convex  
**Sign-in:** Email/password or Google OAuth → session set via `setActive()`  
**MFA:** If the account requires second-factor, the app sends an email code and verifies it

**Google** is handled by `hooks/useGoogle.ts`, with Clerk's `startSSOFlow({ strategy: "oauth_google" })`. `UserSync` then calls `users.store` to create or refresh the Convex row.

`lib/clerkError.ts` turns Clerk's errors into sentences a person can act on, next to the field they belong to. A form that gets no answer gives up after 15 seconds and says so.

Sessions are kept in `expo-secure-store` through the `tokenCache` in `lib/auth.ts`.

After successful auth, users are navigated to `/(root)/(tabs)/home`.

### 4.3 Design System

The look, its rules and how to extend it are described in **[docs/DESIGN.md](docs/DESIGN.md)**. In short: one black ink on coloured paper, one paper per kind of event, neutral ground around it.

- **`theme/tokens.ts`** holds every colour, size and radius.
- **`context/ThemeContext.tsx`** gives components their colours by role, and keeps the choice between light, dark and automatic in SecureStore (`sinoticket_theme`). The parts drawn by the phone itself, such as the tab bar, alerts and the keyboard, follow that choice.

```tsx
const { c, isDark } = useTheme();   // c.ground, c.panel, c.text, c.soft, c.solid…
<OnPaper paper={paperOf(event.category)}>…</OnPaper>   // inside, everything is printed in ink
```

### 4.4 Data Fetching Layer

**`lib/convex.ts`** wraps the Convex React client:

| Export | Description |
|---|---|
| `convex` | The shared `ConvexReactClient` (reads `EXPO_PUBLIC_CONVEX_URL`). Use `convex.query(...)` / `convex.mutation(...)` for one-off calls |
| `api` | Typed references to the backend functions, e.g. `api.events.list` |
| `useLiveQuery(ref, args, options?)` | Live query with an offline cache. Returns `{ data, loading, error, isOffline }`; `data` updates by itself when the database changes, so there is nothing to refetch. `{ authenticated: true }` waits for the Clerk session |
| `useApiMutation(ref)` / `useApiAction(ref)` | Like `useMutation` / `useAction`, but errors carry a clean message for `Alert.alert` |
| `errorMessage(err)` | Extracts the readable message from a Convex error |

Example (public, live):
```ts
const { data, loading } = useLiveQuery(api.events.list, { limit: 20, page: 1 });
```

Example (signed-in user):
```ts
const { data } = useLiveQuery(api.tickets.mine, {}, { authenticated: true });
const checkout = useApiMutation(api.tickets.checkout);
await checkout({ reservation_id, payment_method: "Card" });
```

`app/_layout.tsx` wraps the app in `ConvexProviderWithClerk`, and `components/UserSync.tsx` creates/refreshes the user's row in Convex after sign-in.

**Offline.** Results are saved in AsyncStorage as they arrive, under `sinoticket_cache_…`, and shown when Convex can't be reached; `isOffline` is then true. Signing out deletes them. `useOnline()` (`context/OnlineContext.tsx`) tells whether Convex is reachable, and says no only after a few seconds of silence, so a short gap doesn't flash a warning.

### 4.5 Screen Reference

#### Home (`/(tabs)/home.tsx`)
- Live query `api.events.list`. Category and search filter the loaded events on the phone, so they answer at once and work offline
- The next three events by date hang as posters in a deck, the others follow as a list. Your own next event is a ticket below the deck
- Search looks in the title, venue, line-up and description, and ignores accents

#### Event (`/(root)/event/[id].tsx`)
- Live query `api.events.get`; the poster you tapped grows into the page
- Poster, choice of ticket with the places left, description, line-up in stage order, and the venue with a link to the map
- "Choose my seat" → `seat-selection` with `event_id` and `category_id`

#### Seat selection (`/(root)/seat-selection.tsx`)
- Live query `api.seats.list` with `event_id`: seats change on every phone as soon as someone else holds or buys them, in blocks of 400
- Up to 10 seats for one event, all sections together, and never more than the tickets left. Seats the user already holds (`api.reservations.mine`) are chosen from the start; tapping one again gives it back (`reservations.cancel`)
- "Hold my seats" calls `reservations.reserve` for each seat with its `category_id` (15-minute hold), then → `checkout`. If a seat is refused, it says why: taken, sold out, too many, or the sale is over

#### Checkout (`/(root)/checkout.tsx`)
- Order, countdown of the hold, and payment method (Mobile Money / card, simulated)
- Calls `tickets.checkout` for each reservation: records the payment, issues the ticket and its code, sends a notification. After a partial failure only the unpaid seats are sent again
- When the hold runs out, or the event starts or is ended meanwhile, it says so and leads back to the event

#### Success (`/(root)/success.tsx`)
- The ticket comes out of a printer; pulling it off opens the wallet

#### Wallet (`/(tabs)/ticket.tsx`)
- Live query `api.tickets.mine`, saved on the phone under `active_tickets`
- Shows tickets until 12 hours after the start. Tapping one turns it over to its QR code, which opens by itself from 3 hours before the start; the screen then goes to full brightness
- When the ticket is scanned, "You're in" is stamped on it live. A ticket can be saved as a picture
- Accepts `event` or `ticket` as a parameter, to open on that ticket (used by notifications)

#### History (`/(tabs)/history.tsx`)
- The same query. Used tickets are torn and in colour; unused and refunded ones are grey. The seats of one evening are one ticket

#### Notifications (`/(root)/notifications.tsx`)
- Live query `api.notifications.list`; everything counts as read once it has been seen (`notifications.markAllRead`)

#### Scanner (`/(root)/scanner.tsx`), admins only
- First the event: with exactly one at door time it is chosen by itself, otherwise the page asks (`events.door`). It stays at the bottom of the screen, with a button to change it
- Reads a code with the camera and calls `tickets.verify` with the event, which marks the ticket `Used`
- The answer fills the screen: let in, already used, refunded, another event, or unknown. A ticket for another event is not marked, because its owner still needs it. It never queues a check: without a network it says so

#### Personal details (`/(root)/personal-info.tsx`)
- Name and photo are saved to Clerk (`user.update`, `user.setProfileImage`); name, phone and the address of the photo also to Convex with `users.update`

### 4.6 Component Library

The building blocks are in `components/ui/`:

| Component | Purpose |
|---|---|
| `Screen`, `TopBar` | The frame of a page |
| `Bar` | Colour of the clock and battery. Use this, not `StatusBar`: iOS 27 asks the page in front, so the root stack hands on what the newest `Bar` wants |
| `Txt`, `PosterTitle`, `PosterText` | Text, and titles set like a poster: every line fills the width |
| `Press`, `Button`, `TextLink`, `RoundButton`, `TicketButton` | Everything you can press. `TicketButton` is the one that buys |
| `CodeField`, `Segments`, `Rows` | The code from an e-mail, and settings |
| `LanguageMenu` | The language button of the welcome page and its list. It shows every language of `i18n/resources.ts` |
| `Print`, `Picture`, `Spin3D` | Photographs in one ink, 3D objects, and 3D objects that turn |
| `Nothing`, `Failed`, `Note`, `Bone`, `Holes` | Empty, gone wrong, notice, loading |

The others live in the folder of the page they belong to: `components/ticket/`, `seats/`, `event/`, `home/`, `auth/`, `profile/`.

All forms are made of the same parts, in `components/auth/`:

| Component | Purpose |
|---|---|
| `AccountPage` | The frame: an object on blue, and a sheet with the form that rises with the keyboard and fits on small phones |
| `Slip`, `SlipLine` | The form: one card with a line for every answer |
| `Tickets`, `HangingPass` | The objects above the form |
| `Lines` | The address and password lines, with their checks |
| `CodeStep`, `Choices`, `GoogleButton` | The step with the code from the e-mail, and the other ways in |

`PassCard` is the member's pass with your name and photo. The profile, sign-up and the personal details show the same one.

### 4.7 Native Tab Bar

The tab bar is the one of the phone, through `NativeTabs` from **`expo-router/native-tabs`**: `UITabBar` with SF Symbols on iOS, Material navigation with `MaterialIcons` on Android. See `app/(root)/(tabs)/_layout.tsx`.

It lies on top of the page, so pages in the tabs ask `useTabArea()` (`hooks/useTabArea.ts`) how much room is left above and below.

---

## 5. Backend Architecture

### 5.1 Convex

There is no server to run or deploy by hand. The backend is the set of functions in `/convex`, hosted by Convex:

- **Queries** read data and are live: clients re-render when results change.
- **Mutations** write data. Each one is a serializable transaction, which is what prevents two people from booking the same seat.
- **Actions** talk to the outside world (Expo push, Clerk API) and run long batch jobs (bulk seat generation).
- **Scheduler / crons** release expired seat holds and mark past events as ended.
- **File storage** holds event images uploaded from the admin dashboard.

`npx convex dev` pushes changes to your dev deployment as you save; `npx convex deploy` ships to production.

### 5.2 Data Models

All tables are defined in `convex/schema.ts`. Convex adds `_id` and `_creationTime` to every document; functions also return `createdAt`/`updatedAt` ISO strings for the UIs. Below is the Entity Relationship Diagram showing how these documents interconnect:

```mermaid
erDiagram
    USER ||--o{ EVENT : "admin_id (manages)"
    USER ||--o{ RESERVATION : "user_id"
    USER ||--o{ TICKET : "attendee_id"
    USER ||--o{ NOTIFICATION : "user_id"
    USER ||--o{ PUSH_TOKEN : "user_id (signed in on)"
    VENUE ||--o{ EVENT : "venue_id"
    VENUE ||--o{ SECTION : "venue_id"
    SECTION ||--o{ SEAT : "section_id"
    EVENT ||--o{ TICKET : "event_id"
    EVENT ||--o{ RESERVATION : "event_id"
    SEAT ||--o| RESERVATION : "seat_id"
    SEAT ||--o| TICKET : "seat_id"
    USER ||--o{ PAYMENT : "user_id"
    EVENT ||--o{ PAYMENT : "event_id"
    USER ||--o{ INVITE : "added_by (admin)"
    USER ||--o{ VENUE : "admin_id (manages)"

    USER {
        Id _id PK
        string user_id "Clerk external ID"
        string email
        string name
        string role "mirrors Clerk role"
    }
    INVITE {
        Id _id PK
        string email "future organiser without an account"
    }
    NOTIFICATION {
        Id _id PK
        string title
        string type "SYSTEM/BOOKING/PROMO"
        boolean is_read
    }
    PUSH_TOKEN {
        Id _id PK
        string token "one row per phone"
    }
    EVENT {
        Id _id PK
        string title
        date date
        string status "Upcoming/Ongoing/Ended"
        string category
    }
    VENUE {
        Id _id PK
        string name
        string location
        number capacity
    }
    SECTION {
        Id _id PK
        string name
        number seat_count
    }
    SEAT {
        Id _id PK
        number number
        string status "available/reserved/booked"
    }
    RESERVATION {
        Id _id PK
        number expires_at "auto-expires via scheduler"
        string status "Active/Completed/Expired"
    }
    TICKET {
        Id _id PK
        string qr_code
        string status "Active/Used/Refunded"
    }
```

#### User
```js
{ user_id, email, name, profile_photo, phone_number,
  role, preferences, is_verified, push_tokens, last_login }
```
> `user_id` is the Clerk user ID, and the only way to find someone's row. `role` mirrors Clerk's `publicMetadata.role` and is refreshed on every sign-in, like `email`, see [5.4](#54-authentication--roles). `push_tokens` is no longer used, see [Push token](#push-token-one-row-per-phone).

#### Event
```js
{ title, description, imageUrl, date, venue_id (->Venue),
  admin_id (->User), status: ['Upcoming','Ongoing','Ended'],
  category: ['Music','Sports','Cultural','Business','Fashion'],
  artist_lineup: [{ name, time }],
  ticket_categories: [{ category_id, name, price, section_id, quantity, sold }] }
```

#### Venue
```js
{ name, location, capacity, admin_id (->User), map_data }
```

#### Section
```js
{ venue_id (->Venue), name, description, parent_section_id (->Section), seat_count }
```

#### Seat
```js
{ section_id (->Section), number, status: ['available','reserved','booked'] }
```
> Per-event availability is computed by `seats.list` from tickets and active reservations. The stored `status` is set by whoever manages the hall: a seat that is not `available` can't be reserved for any event there (`by_hand` in the answer).
```js
```

#### Reservation *(auto-expiring)*
```js
{ user_id, event_id, seat_id, category_id, expires_at, status: ['Active','Expired','Completed'] }
```
> `reservations.reserve` schedules `reservations.expire` at `expires_at`, which marks the hold `Expired` and frees the seat. No hold lasts longer than the sale: `expires_at` is never after the start of the event.

#### Ticket
```js
{ event_id, category_id, attendee_id, seat_id, qr_code, status: ['Active','Used','Refunded'] }
```

#### Payment
```js
{ user_id, event_id, amount, currency, status: ['Pending','Success','Failed'],
  payment_method: ['MobileMoney','Card'], transaction_id }
```

#### Notification
```js
{ user_id, title, message, type: ['SYSTEM','BOOKING','PROMO'], is_read, link }
```

#### Push token *(one row per phone)*
```js
{ token, user_id (->User) }
```
> A phone gets the push messages of one person: whoever signed in on it last.
> - **Every start** while signed in, the app sends the phone's token (`users.update({ push_token })`). That takes it away from anyone who had it before.
> - **Signing out** first gives it back (`push.unregister`, called by `forgetPhone()` in `hooks/usePushNotifications.ts`). After 3 seconds without an answer the app signs out anyway.
> - **Phones that are gone** are dropped when Expo reports `DeviceNotRegistered`, either at once or in the receipts that `convex/push.ts` asks for 15 minutes later.

### 5.3 Functions

| Function | Type | Auth | Description |
|---|---|---|---|
| `events.list` | query | Public | List/search events (`search`, `category`, `status`, `page`, `limit`, `all`) |
| `events.get` | query | Public | Single event with venue |
| `events.managed` | query | Staff | One's own events for the dashboard, with whose they are; all of them for an admin |
| `events.door` | query | Staff | The person's events to choose from at the door, also the ones that started lately |
| `events.add` / `update` / `remove` | mutation | Staff, own events | Manage events, within the [rules](#55-rules-of-the-sale) |
| `venues.list` | query | Public | List venues (the owner's name only for staff) |
| `venues.add` / `update` / `remove` | mutation | Staff / venue owner | Manage venues |
| `sections.list` / `get` | query | Public | List sections |
| `sections.add` / `update` / `remove` | mutation | Venue owner | Manage sections (remove cascades to sub-sections and seats) |
| `seats.list` | query | Public | Seats of a section; with `event_id`, live per-event status |
| `seats.generate` / `clearSection` | action | Venue owner | Bulk create / delete seats |
| `seats.update` / `remove` | mutation | Venue owner | Edit a seat |
| `reservations.reserve` | mutation | User | Hold a seat for 15 minutes, within the [rules](#55-rules-of-the-sale) |
| `reservations.cancel` | mutation | User | Release holds |
| `reservations.mine` | query | User | Current holds |
| `tickets.checkout` | mutation | User | Turn a hold into a ticket (simulated payment) |
| `tickets.mine` | query | User | Current user's tickets |
| `tickets.verify` | mutation | Staff, own events | Scanner: check a QR code for one event and mark the ticket used |
| `tickets.listAll` | query | Staff | Tickets for one's own events; all of them for an admin |
| `users.me` / `store` / `update` | query / mutation | User | Profile; `store` syncs the Clerk user after sign-in |
| `users.deleteMe` | action | User | Delete one's own account, at Clerk and here (not for admins) |
| `users.checkExists` | query | Public | Is this email registered? |
| `users.refresh` | action | User | Ask Clerk now which role the caller has |
| `users.list` | query | Admin | All users, searched by name or e-mail |
| `users.addOrganiser` / `removeOrganiser` | action | Admin | Give or take the organiser role, at Clerk and here |
| `users.invites` / `cancelInvite` | query / mutation | Admin | Addresses that wait for their first sign-in |
| `notifications.list` / `unreadCount` | query | User | In-app notifications |
| `notifications.markRead` / `markAllRead` | mutation | User | Mark as read |
| `push.unregister` | mutation | User | Signing out: this phone stops getting the user's push messages |
| `dashboard.stats` | query | Staff | Totals and revenue chart of one's own events, or of everything for an admin |
| `files.generateUploadUrl` / `getUrl` | mutation | Staff | Event image upload |

"Staff" is an admin or an organiser. Where it says "own", an organiser reaches only what is theirs and an admin reaches everything.

Browse and run them in the Convex dashboard (`npx convex dashboard`).

### 5.4 Authentication & Roles

Clerk signs users in and issues JWTs; Convex verifies them (`convex/auth.config.ts`, issuer = `CLERK_JWT_ISSUER_DOMAIN`). Inside a function, `ctx.auth.getUserIdentity()` returns the caller. The helpers in `convex/lib.ts` build on that:

- `requireUser(ctx)`: signed-in user (row created on first use)
- `requireAdmin(ctx)`: user whose role is `admin`
- `requireStaff(ctx)`: admin or organiser
- `requireEventOwner(ctx, eventId)` / `requireVenueOwner(ctx, venueId)`: the organiser it belongs to (`admin_id`), or any admin

The admin role lives in Clerk (`publicMetadata.role = "Admin"`). On every sign-in `users.syncFromClerk` asks Clerk for the role and the e-mail address, using `CLERK_SECRET_KEY`. Without that key, grant the role by hand: `npx convex run users:setRole '{"user_id":"user_...","role":"admin"}'`. An `email` works too, once it is confirmed.

**Organisers** are added on the dashboard's People page. `users.addOrganiser` writes `publicMetadata.role = "Organiser"` at Clerk first, because Clerk's word replaces the copy here at every sign-in, and then updates the row. An address nobody has signed in with waits in `invites`; the first sign-in with that address, confirmed by Clerk, turns it into the role. No e-mail is sent. An admin's role can only be changed at Clerk. When the role is taken away, the events and venues stay and an admin looks after them.

**An account is never found by its e-mail address.** A row belongs to one Clerk account and is found by its id alone. The address is only kept when Clerk says it is confirmed; what an app sends about itself is for show. Otherwise anyone could type someone else's address and receive their tickets, or their admin role. Two things follow:

- Someone who deletes their account and signs up again starts with an empty wallet, even with the same address.
- A production Clerk app gives everybody a new id. Start production with an empty Convex deployment instead of copying the development data.

**Deleting an account** (Profile, "Delete my account") runs `users.deleteMe`: it deletes the Clerk account with `CLERK_SECRET_KEY`, then the person's messages, phones and held seats. Without tickets the row goes too; otherwise it stays as "Deleted account", so that sales and seats still add up. An account deleted in the Clerk dashboard instead leaves its row here.

### 5.5 Rules of the Sale

They are in `convex/rules.ts`, `convex/lib.ts` and the functions themselves. The app and the dashboard only explain them; the server is what enforces them.

**Buying** (`reservations.reserve`, and again in `tickets.checkout`)
- Tickets are sold until the event starts, or until its status is `Ended`.
- The price is that of the kind of ticket linked to the seat's section. A seat in a section without one is not on sale.
- Paid and held tickets together never exceed the `quantity` of their kind.
- One person holds at most 10 seats for one event at a time.

**At the door** (`tickets.verify`)
- A ticket opens the door of its own event, once.

**Organisers**
- An event with sold tickets can't be deleted or moved to another venue.
- A kind of ticket that has been sold can't be removed or linked to other seats, and its number can't go below what was sold.
- Seats, sections and venues can't be deleted while people have tickets for them. A week after the event they can.
- Everybody may use every venue. An organiser can't delete their own venue, or sections and seats that are on sale, while someone else has an event there.

The server refuses with one of the sentences in `REFUSED` (buyers) or `SOLD` (organisers). The app and the dashboard recognise these and say them in the reader's language. Installed apps keep the sentences they were built with, so don't reword them.

---

## 6. Booking Flow (End-to-End)

Seat holds and purchases are Convex mutations, which run as serializable transactions, so two people can never hold or buy the same seat, or the last ticket.

```mermaid
sequenceDiagram
    participant User
    participant App
    participant Auth as Clerk
    participant Convex as Convex functions
    participant DB as Convex DB

    User->>App: Opens event detail
    App->>Convex: events.get (live query)
    Convex-->>App: Event data
    User->>App: Taps "Book Now" & picks a category
    App->>Convex: seats.list(section_id, event_id) (live query)
    Convex-->>App: Seats with per-event status (updates live)
    User->>App: Selects seats, taps Continue

    Note over App,Auth: Signed-in users only (the (root) stack requires a Clerk session)
    App->>Auth: Get session token
    Auth-->>App: JWT (sent to Convex automatically)

    App->>Convex: reservations.reserve (one per seat)
    Convex->>DB: Create hold (15 min) + schedule reservations.expire
    Convex-->>App: Reservation IDs

    User->>App: Chooses payment method, taps Pay
    App->>Convex: tickets.checkout (one per reservation)
    Convex->>DB: Payment + Ticket (QR code), hold → Completed, sold count +1
    Convex->>DB: Booking notification
    Convex-->>App: Ticket
    Convex-)User: Expo push notification (scheduled action)

    App->>User: Success screen; wallet updates live
```

If the user never pays, `reservations.expire` runs at the deadline and the seat becomes available again.

---

## 7. Environment Variables

### Mobile app (`/.env`, `/.env.local`)
```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
EXPO_PUBLIC_CONVEX_URL=https://<your-deployment>.convex.cloud   # written by `npx convex dev`
EXPO_PUBLIC_SENTRY_DSN=https://...                              # Sentry project sinoticket-app; without it nothing is sent
SENTRY_AUTH_TOKEN=...                                           # a secret, only in .env.local: readable errors from Release builds
```

### Admin dashboard (`/admin-dashboard/.env`)
```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_CONVEX_URL=https://<your-deployment>.convex.cloud
VITE_SENTRY_DSN=https://...     # Sentry project sinoticket-web; without it nothing is sent
```

For builds, `VITE_SENTRY_DSN` is in `.env.production`, which is in git because it is no secret: Vercel needs no setting for it. `SENTRY_AUTH_TOKEN` on Vercel is optional, and a secret, for readable errors.

### Convex deployment (set with `npx convex env set NAME value`)
```env
CLERK_JWT_ISSUER_DOMAIN=https://<your-app>.clerk.accounts.dev   # Clerk "Frontend API URL"
CLERK_SECRET_KEY=sk_test_...                                    # lets Convex ask Clerk for the role and the confirmed e-mail address
```

---

## 8. Skills & Agent Setup

If you work with an AI coding agent, Expo's own skills help it: `npx skills add expo/skills` puts them in `.agents/skills/`. That folder is not in git, so everyone adds them once. The useful ones for this project:

| Skill | Purpose |
|---|---|
| `building-native-ui` | Complete guide for building Expo Router UIs |
| `expo-api-routes` | API route patterns for EAS Hosting |
| `expo-cicd-workflows` | EAS CI/CD workflow YAML files |
| `expo-deployment` | iOS / Android / Web deployment |
| `expo-dev-client` | Distribution and dev build setup |
| `expo-module` | Writing native Expo modules (Swift/Kotlin) |
| `native-data-fetching` | React Query, SWR, fetch patterns |
| `upgrading-expo` | SDK upgrade guide |
| `use-dom` | Expo DOM components (web in native) |

---

## 9. Known Patterns & Conventions

### Styling
- `StyleSheet.create` at the end of the file, for everything that doesn't depend on the theme
- **Colours** always come from `const { c } = useTheme()`, never as a hex value in a component
- **Texts** always come from `t("…")`; the compiler checks the key
- **Motion** uses `transform` and `opacity` on the UI thread, and respects "Reduce motion"
- The React Compiler is on: no `useMemo`/`useCallback` for speed alone, no refs read while rendering

### Navigation
- Use `useRouter()` from `expo-router` for programmatic navigation
- Pass complex params via `router.push({ pathname, params })`
- Deep link paths use the file-system path convention e.g. `/(root)/event/[id]`

### API Calls
- Screens that display data: `useLiveQuery(api.module.fn, args)` (add `{ authenticated: true }` for user data)
- Writes: `useApiMutation(api.module.fn)`
- One-off calls outside hooks: `convex.query(...)` / `convex.mutation(...)`

### Error Handling
- Backend functions fail with `fail("message")` (a `ConvexError`); successful calls just return data
- `useApiMutation` / `errorMessage(err)` give the UI the plain message
- `useLiveQuery` exposes failures as `error` instead of throwing

### Error Reports (Sentry)
`lib/sentry.ts` in the app and `admin-dashboard/src/lib/sentry.ts` on the website start Sentry. Each is the first import of its program. The two Sentry projects are `sinoticket-app` and `sinoticket-web`, in the organisation `sino-h7`.

- **What is sent:** crashes, pages that break, answers of the backend that are real faults, `console.warn` and `console.error` as logs, and how fast pages open (one visit in ten). While you build, everything is sent, marked `development`.
- **What is not sent:** a `ConvexError`. "Sold out" is the backend doing its work.
- **Caught an error yourself?** Call `report(error)`.
- **Nobody's details.** E-mail addresses, ticket codes and what follows the `?` in an address are taken out before sending. Never put a name in a `console.warn` or an error message: a name can't be recognised.
- **Replays** are sent only when something broke. All words and pictures are painted over. A new native view that shows something private goes in `maskedViewClasses`.
- **Readable errors:** a build with `SENTRY_AUTH_TOKEN` sends Sentry the map from the built code to ours. `npm run iphone` leaves that step out when the token is missing.
- **Version:** `@sentry/react-native` is newer than the one Expo recommends (`expo.install.exclude` in `package.json`): versions before 8.33 can't follow the pages of Expo Router 58. Drop the exception once Expo recommends 8.33 or later.
- **The backend** has no Sentry of its own. Its faults are reported by the app or website that got the answer, under the name of the function (`convex.function`); the details are in the Convex dashboard, under Logs.

---

*This document is auto-generated and maintained alongside the codebase. Update it when adding new screens, models, or architectural changes.*
