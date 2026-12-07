# Sri Samardh website and PWA

The website uses a local SQLite database for its catalog, pickup orders, chat
catalog lookup, and owner dashboard. It does not connect to Supabase. The
database file is `web/.data/sri-samardh.sqlite`; the starter catalog is seeded
on first run. Products with prices supplied by the shop are added to the cart;
other starter products remain unavailable until their price and stock are
confirmed. Node.js 22.13 or newer is required for its built-in SQLite support.

## Run on Windows

From the repository folder in PowerShell:

```powershell
Set-Location .\web
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Set `ADMIN_PASSWORD` to a password at least 12 characters long and
`ADMIN_SESSION_SECRET` to a random secret at least 32 characters long in
`.env.local`. Set `GROQ_API_KEY` if you want AI-assisted chat. The menu,
checkout database, order tracking, and dashboard data do not need remote
database credentials.

Keep `.data/` and `.env.local` private and backed up as appropriate. Do not
place the database on an ephemeral/serverless filesystem; SQLite needs
persistent storage.

Then start the site:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. To check a production build:

```powershell
npm run lint
npm run build
npm start
```

## Customer accounts and menu

Customers create an account at `/signup` with their name, email, phone number,
address, and password, then sign in at `/signin`. The menu, cart, checkout, and
menu assistant require a signed-in account. Only products with a confirmed
price and available stock are shown. Cart totals update as quantities change;
checkout uses the contact details saved to the account.

Customer passwords are stored as scrypt hashes. Account profiles and signed
HTTP-only sessions are stored/secured using the local SQLite database. Sign-out
clears the device's saved cart. Email verification and password recovery are not
configured; no email or SMS service is connected.

The supplied product list is kept in `data/menu-catalog.csv` and imported by
versioned SQLite migrations. Menu cards show each product's category, brand,
variant, pack size, unit, price, and availability. Keep this CSV with the
deployed website. To import future catalog edits, add an incremental migration
in `src/lib/sqlite/database.ts`; do not rename a migration that has already
run, and back up the SQLite database first.

The owner dashboard is at `/admin`. It uses the local admin password and a
signed, HTTP-only session cookie. Orders are stored in the local SQLite file;
the dashboard checks for new orders every 15 seconds. Configure confirmed
prices and availability for products not yet configured in the dashboard
before accepting orders.

Checkout rechecks current stock and price in SQLite and stores order line-item
snapshots. Customers select cash or UPI to pay at pickup. The chat rate limit
is also stored in the local database. `SHOP_TIMINGS` and `SHOP_MIN_ORDER` are
optional FAQ values; `GROQ_API_KEY` and `GROQ_MODEL` configure AI responses.

Existing data in the remote Supabase project is left untouched and is not
automatically copied into SQLite. The Expo app in `../mobile/` still uses
Supabase; its configuration and database setup remain in that app's README.
