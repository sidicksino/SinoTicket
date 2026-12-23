# SinoTicket Website and Admin Dashboard

The landing page of SinoTicket at `/`, and at `/admin` the portal for administrators: events, venues, sections, seats, tickets and users. Built with React + Vite, signs in with Clerk and reads/writes data through the Convex backend in [`/convex`](../convex).

## Run it

```bash
cd admin-dashboard
npm install
npm run dev
```

Needs `admin-dashboard/.env`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_CONVEX_URL=https://<your-deployment>.convex.cloud
```

The landing page is on http://localhost:5173, the dashboard on http://localhost:5173/admin. Only users with the Clerk role `Admin` can get past its sign-in page.

`npm run film` renders the film of the landing page as a video (French and English, in `out/`). `npm run film:studio` opens it in Remotion Studio.

See [PROJECT_GUIDE.md](PROJECT_GUIDE.md) for structure and conventions.
