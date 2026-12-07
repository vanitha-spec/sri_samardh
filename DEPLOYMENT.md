# Sri Samardh launch and deployment guide

This guide covers the web PWA, mobile Supabase setup, Android EAS builds,
Google Play, SEO, Google Business Profile, and release checks. The website
currently stores data in a local SQLite file; read the hosting limitation in
section 3 before considering a public deployment.

## 1. Confirm launch details first

Do not launch with the starter catalog as-is. Only the product prices and
availability provided for this shop have been entered; other items remain
unavailable. Confirm every product and stock level in the website owner
dashboard before accepting pickup orders. Confirm opening hours, any minimum
order policy, and whether the supplied location needs a more precise
street-level address. Do not publish example or placeholder values. The
website does not display a shop phone number or use WhatsApp for orders.

Prepare a privacy policy and terms/order policy that accurately explain what
customer name, email, phone, pickup note, and order data the shop stores, who
can access it, how long it is retained, and how customers can contact the
shop. No automated order email is sent. The owner should review these before
using customer data in production.

## 2. Configure Supabase for mobile

The website does not use Supabase. These steps configure the Expo app and its
mobile catalog; they do not populate the website's SQLite database.

1. Create or use a Supabase project and keep its database password private.
2. In **SQL Editor**, run `supabase/schema.sql`, then `supabase/seed.sql`.
   If this project has the previous delivery schema, run
   `supabase/migrations/20260603000000_pickup_orders.sql` before deploying this
   version. It retains any historical address/landmark columns and values but
   stops collecting them for new orders.
3. Use **Table Editor** to set confirmed product prices and stock for mobile.
4. Confirm RLS policies are enabled and test the mobile app with a customer
   account where applicable.

Only the mobile app uses the public anon key. Review current
[Supabase plans and limits](https://supabase.com/pricing) before launch.

## 3. Website hosting and SQLite persistence

The website stores its catalog, orders, and rate-limit counters in
`web/.data/sri-samardh.sqlite`. This local-file database requires Node.js
22.13+ and persistent storage. Do not deploy this version to Vercel or another
serverless/ephemeral filesystem: the database can be lost on redeploy and
separate instances will not share it.

For production, first move the SQLite file to a durable, backed-up volume on a
single persistent Node host, or migrate the website to a managed database and
validate concurrency, backups, and restores. Until then, run the website on a
single persistent host and keep `.data/` and `.env.local` out of source control.

### Deploy the website to a VPS with Docker

The website includes a Docker Compose setup with a persistent SQLite volume and
Caddy for automatic HTTPS. This is for one VPS and one web container; do not
scale it to multiple replicas. The native mobile app is not included in this
website deployment.

1. Point a DNS `A` record for a registered domain to the VPS public IPv4
   address. If using `AAAA`, ensure the VPS also accepts IPv6 traffic. Allow
   inbound ports 80 and 443 in the provider firewall.

   For temporary testing without a purchased domain, you can use the
   third-party `nip.io` wildcard hostname. Get the VPS public IPv4 from the
   provider dashboard (or run `curl -4 https://api.ipify.org` on the VPS), then
   use `<VPS_IPV4>.nip.io` as the hostname. This is not a domain you own and
   should not be treated as a permanent business address.
2. Install Docker Engine and the Docker Compose plugin on an Ubuntu/Debian VPS.
   Clone the repository on that VPS, then enter `web/`:

   ```sh
   git clone https://github.com/vanitha-spec/sri_samardh.git
   cd sri_samardh/web
   ```
3. Create the production environment file and edit it locally on the VPS:

   ```sh
   cp .env.production.example .env.production
   nano .env.production
   ```

   Set `SITE_DOMAIN` to a hostname that resolves to the VPS and
   `NEXT_PUBLIC_SITE_URL` to its `https://` URL. For temporary `nip.io` use,
   replace `<VPS_IPV4>` in both values with the actual address, for example
   `SITE_DOMAIN=203.0.113.10.nip.io` and
   `NEXT_PUBLIC_SITE_URL=https://203.0.113.10.nip.io` (the address shown is an
   example only). Set a unique `ADMIN_PASSWORD` (at least 12 characters) and
   generate `ADMIN_SESSION_SECRET` with `openssl rand -base64 48`. Keep this
   file private; do not commit it or paste secrets into chat. `GROQ_API_KEY` is
   optional.
4. From `web/`, validate configuration and start the site:

   ```sh
   docker compose --env-file .env.production config --quiet
   docker compose --env-file .env.production up --build -d
   docker compose --env-file .env.production ps
   docker compose --env-file .env.production logs --tail=100 web caddy
   ```

   Caddy obtains and renews the HTTPS certificate when the public DNS record
   points to this VPS. The site then appears at `https://<SITE_DOMAIN>`.
5. Keep the named `shop-data` volume intact during updates. Back up the SQLite
   volume and test restoring it; do not delete volumes with `docker compose
   down -v`. Configure off-site backups and monitor disk space before accepting
   real orders.

The Compose file requires a hostname that resolves to the VPS and an HTTPS URL
at build time. Do not use an unregistered name. This workspace cannot access
or publish to the user's VPS, so run these commands from the VPS itself.

For local or persistent-host verification, open `/`, `/cart`, `/checkout`,
`/admin`, `/robots.txt`, `/sitemap.xml`, and `/manifest.webmanifest`.

## 4. Verify the installable PWA

The web app provides a web manifest, branded icons, a service worker, an
offline navigation screen, and a browser install button when the browser
supports its install prompt. The service worker does **not** cache catalog,
cart, checkout, admin, order, or API responses; checkout requires a live
connection.

1. Confirm the production site uses HTTPS and `NEXT_PUBLIC_SITE_URL` is set.
2. In Chrome/Edge DevTools, inspect **Application → Manifest** and
   **Application → Service Workers**. Confirm the manifest loads, the 192 px
   and 512 px icons are valid, and `/sw.js` is active.
3. Test the install button where the browser raises `beforeinstallprompt`.
   On iPhone/iPad Safari, use **Share → Add to Home Screen**.
4. After the site has loaded once, switch offline and navigate to another
   page. It should show the offline screen rather than stale account/order
   information. Reconnect and verify checkout works normally.
5. Re-run a Lighthouse audit after adding the final production domain, content,
   product images, and verified contact details.

## 5. SEO and Google Business Profile

The web app includes page metadata, Open Graph/Twitter metadata, a
`CafeOrCoffeeShop` JSON-LD entity, `robots.txt`, and a sitemap. The business
schema omits a street-level address, phone, and opening hours because those
details were not provided. The website displays the location provided by the
owner: “Jayanagar, Bhagyanagar, KPHB, Hyderabad, Telangana 500072.” Add only a
verified street address or hours to structured data after the owner confirms
them. Set `NEXT_PUBLIC_SITE_URL` before submitting the sitemap; without it the
sitemap contains no public URL.

1. Create a Google Search Console property for the final domain and verify
   ownership using a method Google provides.
2. Submit `https://your-domain.example/sitemap.xml` in Search Console and
   inspect the homepage URL after deployment.
3. Create or claim one Google Business Profile if the shop qualifies as a
   customer-facing location or service-area business. Use the real-world name
   **Sri Samardh**, the fewest accurate categories, the verified shop location,
   confirmed hours, the website, and only the public contact details the owner
   chooses to publish.
4. Complete Google's required verification. Add original storefront, menu,
   and shop photographs only with permission; keep menus and products current.
5. Ask real customers for honest reviews without incentives or review gating.
   Respond professionally and never publish customer order details.
6. Keep the profile aligned with the actual shop signage and operations.
   Review [Google's Business Profile guidelines](https://support.google.com/business/answer/3038177)
   before editing; inaccurate names, duplicate listings, and invented service
   areas can lead to profile changes or suspension.

## 6. Build and release Android with Expo EAS

1. Review `mobile/README.md`. Replace `mobile/.env`'s example values with the
   production Supabase URL and anon key and website API origin. These
   `EXPO_PUBLIC_*` values are public client settings;
   never add the service-role or Groq key to EAS mobile variables.
2. In a terminal:

   ```powershell
   Set-Location .\mobile
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   Use the Expo account that will own the app. `eas init` links the project and
   adds its project ID; keep that generated ID in app configuration.
3. Add the public `EXPO_PUBLIC_*` values to the Expo project's EAS environment
   for the build environment you use. Cloud builds do not read a developer's
   local `.env` file unless it is explicitly supplied through the build
   environment. Never upload secrets in a public source file.
4. Build and install an internal APK for owner testing:

   ```powershell
   npx eas-cli@latest build --platform android --profile preview
   ```

   Test the downloaded artifact on a real Android device with production-like
   catalog and order flows.
5. Build the Play Store Android App Bundle:

   ```powershell
   npx eas-cli@latest build --platform android --profile production
   ```

   EAS can manage Android signing credentials; keep account recovery and
   signing access with the owner. See the [Expo Build guide](https://docs.expo.dev/build/setup/)
   and current [`eas.json` reference](https://docs.expo.dev/eas/json/).
6. Create the Play Console app listing. Provide the app name, short/full
   descriptions, feature graphic, screenshots, support contact, privacy-policy
   URL, Data safety responses, content rating, target audience, and app access
   instructions accurately. Upload the AAB to internal testing, then complete
   closed/open testing as required before production.
7. New personal Play Console accounts created after November 13, 2023 must
   currently complete a closed test with at least 12 opted-in testers for 14
   continuous days before applying for production access. Requirements can
   change; check [Google Play's current account and testing requirements](https://support.google.com/googleplay/android-developer/answer/6112435)
   and [personal-account testing rules](https://support.google.com/googleplay/android-developer/answer/14151465).
   Google currently lists a one-time US$25 developer registration fee; check
   the current sign-up page for payment availability and terms.
8. Submit through Play Console or follow the [Expo Submit guide](https://docs.expo.dev/submit/).
   Monitor Play review and staged rollout; do not promise a release date before
   Google's review.

## 7. Pre-launch test checklist

- [ ] Confirm the menu has current prices, variants, stock, and approved product
      descriptions; tobacco is not digitally listed.
- [ ] Browse all nine categories, search product names/synonyms, and verify
      unavailable or unpriced items cannot be added.
- [ ] Add/remove items, change quantities, restart the browser/app, and confirm
      the cart persists without changing server prices.
- [ ] Place a cash-at-pickup order and a UPI-at-pickup order in a test
      environment. Verify the database computes the total and the admin sees
      the name, email, phone, and items.
- [ ] Verify missing fields, invalid phone numbers, out-of-stock products, and
      changed prices produce clear errors and do not create an order.
- [ ] Verify the confirmation ID and store directions; verify order tracking
      succeeds only for the matching order ID, email, and phone.
- [ ] Test chatbot menu questions, available/unavailable products, an unknown
      item (exact fallback), tobacco request, prompt-injection attempt, PII
      refusal, rate limit, and Telugu/Hindi replies.
- [ ] Sign in as the owner; verify admin product edits, FIFO pickup queue,
      ready/picked-up statuses, 15-second order alerts, and collected-sales
      summary. Verify signed-out requests are denied.
- [ ] Test PWA manifest/install/offline behavior and all public SEO endpoints.
- [ ] Install the EAS preview APK on a real phone; test slow network, app
      relaunch, chat API connectivity, pickup-order flow, and store directions.
- [ ] Check the privacy policy, pickup-order policy, support contact, store
      listing, and Google Business Profile for accurate details.
- [ ] Before production, run `npm run lint` and `npm run build` in `web/`, plus
      `npm run lint`, `npm run typecheck`, and `npx expo-doctor` in `mobile/`.

No live order, Supabase, Groq, store submission, or production hosting tests
were performed in this workspace because account credentials and confirmed
shop details are not configured.
