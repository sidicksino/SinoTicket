<div align="center">

<img src="assets/icons/ios-light.png" alt="SinoTicket logo" width="96" />

# SinoTicket

**Event ticketing for Chad: discover events, pick your seat, and keep your ticket on your phone.**

![Expo](https://img.shields.io/badge/Expo-58-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-0.86-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Convex](https://img.shields.io/badge/Backend-Convex-EE342F)
![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?logo=clerk&logoColor=white)
![Platforms](https://img.shields.io/badge/Platforms-iOS_|_Android-lightgrey)

</div>

<p align="center">
  <img src="docs/screenshots/overview.webp" alt="Welcome page, home, event, live seat map and ticket wallet" width="100%" />
</p>

---

## About

Paper tickets sold at the door mean queues on the day, no way to choose a seat in advance, and tickets that are easy to fake. Organizers also can't see how sales are going until the event starts.

**SinoTicket** puts the whole process on a phone:

- **Attendees** browse upcoming events, choose a ticket category and an exact seat, pay, and get a QR-code ticket in their wallet.
- **Organizers** create venues, sections, seats and events from a web dashboard, follow sales live, and scan tickets at the entrance with the same app.

The app is available in **English and French** and supports **light and dark mode**.

## Features

### For attendees
- **Discover events:** posters to swipe through, a filter by category (Music, Sports, Cultural, Business, Fashion), and a search by artist, team or venue.
- **Event pages:** poster, date and time, venue with a link to the map, line-up, and ticket prices in XAF.
- **Live seat map:** when someone else buys a seat, a person sits down in it on every phone. A seat on hold has a ticket lying on it.
- **Fair seat holds:** a chosen seat is held for 15 minutes during checkout, then released automatically if unpaid. Two people can never buy the same seat, and one person can hold at most 10 seats for an event.
- **Checkout:** Mobile Money or card. Payment is simulated for now, so no real money moves.
- **Wallet:** the ticket comes out of a printer when you buy it, and turns over to its QR code at the door. The code opens by itself from three hours before the start, and can be saved as a picture.
- **Works without a network:** saved events and tickets open offline, because reception at the door is often bad.
- **History:** every event you went to stays as a torn ticket.
- **Notifications:** an inbox in the app, and a push notification that opens the new ticket.
- **Accounts:** email or Google sign-in, and a pass with your own name and photo. The language and the theme are up to you.

### For organizers
- **Their own events only:** an organizer sees the sales and buyers of their own events, and scans only their own tickets. They can use every venue, and change the ones they added. An admin reaches everything.
- **Ticket scanner:** scan a QR code at the door. The whole screen says whether to let the person in. A ticket can't be used twice, and a ticket for another event doesn't open the door.
- **Admin dashboard (web, at `/admin`):**
  - Revenue, tickets sold, users and events at a glance, with a six-month sales chart.
  - Manage venues, sections (nested), and seats (generate thousands at once).
  - Create and edit events: images, categories, line-up, and ticket categories linked to sections.
  - Browse tickets, and for admins everyone who has signed up.
  - Admins add organizers on the People page: find someone by name or email, or enter the address of someone who has no account yet.
  - What people have bought is protected: an event with sold tickets, its venue and its seats can't be deleted by mistake.

## Screenshots

| Welcome | Sign in | Create an account |
|:---:|:---:|:---:|
| <img src="docs/screenshots/welcome.webp" alt="Welcome page" width="220" /> | <img src="docs/screenshots/sign-in.webp" alt="Sign-in page with three tickets" width="220" /> | <img src="docs/screenshots/sign-up.webp" alt="Sign-up page: your name is printed on your pass while you type" width="220" /> |
| **Home** | **Event** | **Seat map** |
| <img src="docs/screenshots/home.webp" alt="Home with a deck of posters" width="220" /> | <img src="docs/screenshots/event.webp" alt="Event page" width="220" /> | <img src="docs/screenshots/seats.webp" alt="Live seat map in front of a 3D stage" width="220" /> |
| **Checkout** | **Ticket printed** | **Wallet** |
| <img src="docs/screenshots/checkout.webp" alt="Checkout with a countdown" width="220" /> | <img src="docs/screenshots/printed.webp" alt="The ticket comes out of a printer" width="220" /> | <img src="docs/screenshots/wallet.webp" alt="Ticket in the wallet" width="220" /> |
| **QR code** | **History** | **Scanner** |
| <img src="docs/screenshots/code.webp" alt="Back of the ticket with its QR code" width="220" /> | <img src="docs/screenshots/history.webp" alt="Torn tickets of past events" width="220" /> | <img src="docs/screenshots/scanner.webp" alt="Scanner saying welcome" width="220" /> |
| **Profile** | **Personal details** | **Dark mode** |
| <img src="docs/screenshots/profile.webp" alt="Profile as a pass on a lanyard" width="220" /> | <img src="docs/screenshots/details.webp" alt="Personal details with the pass above the form" width="220" /> | <img src="docs/screenshots/home-dark.webp" alt="Home in dark mode" width="220" /> |

The pictures show sample data.

## Design

**The ticket is a real thing.** Every event is printed in one black ink on coloured paper, and every kind of event has its own paper. Titles are set like a wood-type poster: each line fills the width. The tickets, your pass, the stage, the seats and the printer are 3D models, rendered in Blender by the scripts in [`design/`](design).

The rules, and how to extend them, are in **[docs/DESIGN.md](docs/DESIGN.md)**.

## Tech stack

| Part | Technology |
|---|---|
| Mobile app | [Expo](https://expo.dev) (React Native), Expo Router, TypeScript, Reanimated, Skia |
| 3D pictures | [Blender](https://www.blender.org), scripted in Python |
| Backend | [Convex](https://convex.dev): database, server functions, scheduled jobs, file storage |
| Error reports | [Sentry](https://sentry.io), for the app and the website |
| Authentication | [Clerk](https://clerk.com): email and Google sign-in, with roles for admins and organizers |
| Website and admin dashboard | React + Vite, Tailwind CSS, [three.js](https://threejs.org) for the 3D, [Remotion](https://remotion.dev) for the film |
| Notifications | Expo push notifications |
| Languages | i18next (English, French) |

## How it works

```mermaid
graph LR
    App["📱 Mobile app<br/>(Expo)"]
    Admin["🖥️ Admin dashboard<br/>(React + Vite)"]
    Clerk["🔐 Clerk<br/>sign-in"]
    Convex["⚡ Convex<br/>functions + database"]
    Push["🔔 Expo push"]

    App -- "sign in" --> Clerk
    Admin -- "sign in" --> Clerk
    App -- "live queries & mutations" --> Convex
    Admin -- "queries & mutations" --> Convex
    Convex -- "verifies Clerk token" --> Clerk
    Convex -- "booking confirmed" --> Push
    Push --> App
```

- **No server to manage.** The backend is a set of TypeScript functions in [`convex/`](convex) hosted by Convex, so there is no idle server that has to wake up.
- **Live by default.** Screens subscribe to queries, and the seat map, wallet and notification badge update on their own when data changes.
- **Safe booking.** Every write runs as a transaction. Holding a seat checks that nobody else holds or owns it, and checking out turns the hold into a ticket and records the payment in one step.
- **The server decides.** The price, the number of tickets left and the end of the sale are checked in Convex, never trusted from the app. The rules are in [`convex/rules.ts`](convex/rules.ts).
- **Automatic expiry.** Each seat hold schedules its own release 15 minutes later, and an hourly job marks past events as ended.

The full details (data model, every backend function, and the booking sequence) are in **[ARCHITECTURE.md](ARCHITECTURE.md)**.

## Getting started

### Prerequisites
- Node.js 22.13 or newer (Expo 58 needs it)
- Xcode with an iOS simulator, or Android Studio
- Free accounts on [Convex](https://convex.dev) and [Clerk](https://clerk.com)

### 1. Install

```bash
git clone https://github.com/sidicksino/SinoTicket.git
cd SinoTicket
npm install
```

### 2. Configure Clerk

Create `.env` in the project root:

```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
EXPO_PUBLIC_SENTRY_DSN=https://...   # optional: where error reports go
```

In the Clerk dashboard, go to **Configure → Integrations** and turn on **Convex**.

### 3. Start the backend

```bash
npx convex dev
```

The first run asks you to log in and create (or pick) a Convex project. It writes `EXPO_PUBLIC_CONVEX_URL` to `.env.local`, then keeps your functions in sync as you edit. Leave it running.

Tell Convex about your Clerk app (once per deployment):

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
npx convex env set CLERK_SECRET_KEY sk_test_...
```

The secret key lets Convex ask Clerk for each person's role and confirmed e-mail address.

Optionally, add demo data (3 venues in N'Djamena, 9 sections, 360 seats, 5 upcoming events):

```bash
npx convex run seed:run
```

> The seed script **deletes** existing venues, sections, seats, events, reservations, tickets and payments first. Don't run it against real data.

The demo halls and events belong to a placeholder called "Sino Admin". Once you are an admin yourself, take them over, which also removes the placeholder:

```bash
npx convex run seed:handOver '{"admin_email":"you@example.com"}'
```

### 4. Run the app

Build the development client once:

```bash
npx expo run:ios
```

After that, day to day, you only need:

```bash
npx expo start --dev-client
```

The app always looks for this server on port 8081. If another project is using that port, stop it first, or the app will open the other project's code.

#### On your own iPhone

Connect the iPhone with a cable, then:

```bash
npm run iphone
```

This puts the finished app on the phone. It needs no server on your computer. A free Apple account is enough, with three limits: no push notifications, at most three of your own apps on the phone, and after 7 days the app has to be installed again.

The first time, the phone needs two switches: **Developer Mode** (Settings → Privacy & Security), and **trust** for your certificate (Settings → General → VPN & Device Management).

We build the app itself and do not test it in Expo Go. iOS 27 only opens apps that use Apple's "scene" start-up; Expo 58 takes care of that.

### 5. Website and admin dashboard (optional)

Create `admin-dashboard/.env`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_CONVEX_URL=https://<your-deployment>.convex.cloud   # same as EXPO_PUBLIC_CONVEX_URL in .env.local
VITE_SENTRY_DSN=https://...   # optional: where error reports go
```

```bash
cd admin-dashboard
npm install
npm run dev
```

Then open http://localhost:5173.

| Address | What it is | Who |
|---|---|---|
| `/` | The landing page: one ticket in 3D from the seat to the door, what's on, and a short film | Everyone |
| `/help-center`, `/privacy-policy`, `/terms-of-service` | Help and legal pages | Everyone |
| `/admin` | The dashboard | Admins and organizers |

### Tests

```bash
npm test
```

This tries out the rules for seats, prices, tickets, deleting and accounts, in memory. It needs no account and never touches your data.

### Making someone an admin

In the Clerk dashboard, open the user and set their **public metadata** to `{ "role": "Admin" }`. The role reaches Convex the next time they sign in. Admins see the ticket scanner in the app's Profile tab and can sign in to the dashboard.

Organizers are added in the dashboard itself, under **People**. That needs `CLERK_SECRET_KEY` on Convex.

## Project structure

```
SinoTicket/
├── app/                 # Pages (Expo Router)
│   ├── (auth)/          #   onboarding, welcome, sign in / sign up
│   └── (root)/          #   tabs, event, seat selection, checkout, scanner…
├── components/
│   ├── ui/              #   building blocks: text, posters, buttons, fields, 3D pictures
│   └── …                #   event, seats, ticket, home, auth, profile
├── theme/               # Colours, type, the shape of a ticket
├── context/             # Theme, online or offline
├── hooks/               # Push notifications, Google sign-in, tilt…
├── lib/                 # Convex client helpers, session, dates and prices…
├── i18n/, languages/    # English / French texts
├── assets/              # Rendered 3D pictures, stand-in photographs, fonts, icons
├── design/              # The scripts that make those assets
├── scripts/             # Puts the app on your own iPhone
├── convex/              # Backend: schema + server functions
│   ├── schema.ts        #   tables and indexes
│   ├── rules.ts         #   what may be sold, to whom, and until when
│   ├── reservations.ts  #   15-minute seat holds
│   ├── tickets.ts       #   checkout, wallet, QR verification
│   ├── *.test.ts        #   tests of the rules (npm test)
│   └── …                #   events, venues, sections, seats, users, dashboard
├── admin-dashboard/     # Website: landing page at /, admin panel at /admin
└── docs/                # Design notes, and the pictures in this README
```

## Deployment

1. **Backend:** run `npx convex deploy` (it creates the production deployment the first time), then connect your production Clerk app with the same `npx convex env set` commands.
2. **Mobile:** build with EAS, setting `EXPO_PUBLIC_CONVEX_URL`, `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, `EXPO_PUBLIC_SENTRY_DSN` and `SENTRY_AUTH_TOKEN` in the EAS environment.
3. **Website and admin dashboard:** deploy `admin-dashboard/` to Vercel, setting `VITE_CONVEX_URL` and `VITE_CLERK_PUBLISHABLE_KEY` (and, if you like, `SENTRY_AUTH_TOKEN`). Where error reports go is in `admin-dashboard/.env.production`.

`SENTRY_AUTH_TOKEN` is a secret. It lets a build send Sentry the map of our code, so that an error names our own lines. Without it everything works, but errors are hard to read. More in [ARCHITECTURE.md](ARCHITECTURE.md), "Error reports".

Everything runs on the free plans of Convex, Clerk, Vercel and Sentry at the app's current size.

## Roadmap

- [ ] Real Mobile Money (Airtel Money, Moov Money) and card payments
- [ ] Web page for shared event links, for people who don't have the app
- [ ] Refunds and ticket transfers between users
- [ ] Sales reports per event for organizers

## Documentation

- **[ARCHITECTURE.md](ARCHITECTURE.md):** architecture, data model, backend functions, and conventions
- **[docs/DESIGN.md](docs/DESIGN.md):** what the app looks like, why, and how to extend it
- **[MIGRATION.md](MIGRATION.md):** why and how the backend moved from Express/MongoDB on Render to Convex
- **[admin-dashboard/PROJECT_GUIDE.md](admin-dashboard/PROJECT_GUIDE.md):** admin dashboard guide

## Author

Built by **Sidick Abdoulaye Hissein** ([@sidicksino](https://github.com/sidicksino)).
