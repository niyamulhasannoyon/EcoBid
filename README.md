# EcoBid

Hyperlocal recyclable waste marketplace for Bangladesh. Households can prepare waste listings for nearby recyclers, compare bids in BDT/kg, and arrange verified pickups. Phase 1 includes the public experience, role-based registration and login, protected dashboards, and the auth/database foundation.

## Requirements

- Node.js 20+
- PostgreSQL 14+

## Getting started

```bash
npm install
cp .env.example .env
```

Set `DATABASE_URL` to your PostgreSQL connection string, replace `JWT_SECRET` with a random value of at least 32 characters, and fill in the `NEXT_PUBLIC_FIREBASE_*` values from your Firebase web app configuration. Firebase web config values identify the client project and are public; protect the project with Firebase security rules. Then create the database schema and start the app:

```bash
npm run db:migrate -- --name init
npm run dev
```

The app is available at [http://localhost:3000](http://localhost:3000).

## Useful commands

- `npm run typecheck` — TypeScript checks
- `npm run build` — Generate Prisma Client and create a production build
- `npm run start` — Serve the production build
- `npm run db:studio` — Open Prisma Studio

## Phase 1 notes

- Registration and login are backed by PostgreSQL through Prisma. Passwords are bcrypt-hashed and sessions use signed JWTs in HTTP-only cookies.
- Recycler profiles start with `PENDING` NID verification.
- Firebase Analytics initializes client-side only when supported by the browser.
- Sample material rates on the landing page are reference ranges, not live price data.
- The household post dialog and recycler feed are UI previews; listings, bids, payments, OTP pickup verification, and password reset are Phase 2 work.
