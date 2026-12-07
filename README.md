# Sri Samardh ordering system

Sri Samardh is a Telangana tea shop, bakery, and confectionery ordering
project. The monorepo contains a mobile-first Next.js website and an Expo
Android app. The website stores its catalog and pickup orders in local SQLite;
the mobile app continues to use Supabase. Customers submit a pickup order
online, then visit the shop to collect and pay in person.

## Project layout

- `web/` — Next.js App Router, TypeScript, Tailwind, customer site and SQLite-backed admin UI
- `mobile/` — Expo React Native app for Android, using Supabase and the web chat API
- `supabase/schema.sql` — tables, RLS policies, and RPCs used by the mobile app
- `supabase/seed.sql` — nine catalog categories and 70 draft product variants
- `DEPLOYMENT.md` — PWA, Vercel, EAS/Play Store, SEO, Google Business Profile, and release checklist

The website's local SQLite catalog includes the product prices and items
provided for this shop. Remaining unpriced products stay unavailable; confirm
their prices and stock before accepting online orders.

## Set up Supabase for mobile

The website does not connect to Supabase. Existing remote Supabase data is not
changed or copied. The mobile app still requires a Supabase project:

1. Create or use a Supabase project.
2. For a new project, run `supabase/schema.sql`, then `supabase/seed.sql`.
   For a project using the previous delivery schema, run
   `supabase/migrations/20260603000000_pickup_orders.sql` before deploying this
   version. The migration stops new address collection but keeps historical
   address columns/data intact.
3. Use Supabase Table Editor to enter confirmed prices and mark available
   products in stock for the mobile app. The website has a separate local
   catalog managed at `/admin`.
4. See [`supabase/README.md`](./supabase/README.md) for the mobile app setup.

## Run the website on Windows

Open the repository folder in VS Code or Antigravity. In the integrated
PowerShell terminal:

```powershell
Set-Location .\web
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Edit `web/.env.local` with a local admin password and session secret, plus the
optional Groq API key and confirmed shop FAQ values. Follow
[`web/README.md`](./web/README.md) for setup details. No public shop phone
number or WhatsApp setting is used.

Then start the site:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. The owner dashboard is at `/admin`.

## Run the Android app

Follow [`mobile/README.md`](./mobile/README.md) to set the Expo environment
variables and start the Expo development server. Run the website separately
when testing in-app chat; the mobile app calls its `/api/chat` endpoint.

## Checks

From `web/`:

```powershell
npm run lint
npm run build
```

From `mobile/`:

```powershell
npm run lint
npm run typecheck
npx expo-doctor
```

## Status

The website ordering, local SQLite owner dashboard, chatbot, Expo mobile app,
PWA, and deployment/release guidance are implemented. The mobile Supabase and
Groq features, production/EAS builds, and confirmed shop details require their
respective credentials and setup. Follow [`DEPLOYMENT.md`](./DEPLOYMENT.md)
before launch.
