# Sri Samardh mobile app

The Expo React Native app shares the public catalog and order RPCs with the web
shop. It includes searchable/category-filtered products, a persistent cart,
pickup checkout (cash or UPI at the store), order tracking, store directions,
English/Telugu/Hindi labels, and the website's server-side chat API. The owner
dashboard remains on the web. As on the website, only a submitted pickup order
appears in the shop's queue; a private cart is not visible to the owner.

## Configure

1. Apply `../supabase/schema.sql` and `../supabase/seed.sql` to the same
   Supabase project used by the website. For an existing installation, apply
   `../supabase/migrations/20260603000000_pickup_orders.sql` first.
2. In this directory, copy the environment template:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Set these public client values in `mobile/.env`:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
   EXPO_PUBLIC_WEB_API_URL=https://your-deployed-website.example
   ```

Use the Supabase **anon/public** key only. Never put the service-role key or
Groq API key in the mobile app; the chat calls the website's `/api/chat`
server route. No shop phone number or WhatsApp contact is required.

For local development, set `EXPO_PUBLIC_WEB_API_URL` to the reachable Next.js
server. Use `http://10.0.2.2:3000` from an Android emulator or the development
computer's LAN address (for example `http://192.168.1.20:3000`) from a
physical phone. Ensure the phone and computer are on the same network.

## Run from VS Code / Antigravity on Windows

From the repository root in the integrated PowerShell terminal:

```powershell
Set-Location .\mobile
npm install
npm run start
```

Install **Expo Go** on an Android phone and scan the terminal's QR code, or
start an Android emulator and press `a`. Run the website separately from a
second terminal (`Set-Location .\web; npm run dev`) to test chat. The mobile
app's chat requires a reachable website API and configured server-side Groq
and Supabase credentials.

Type-check the app with:

```powershell
npm run typecheck
npx expo-doctor
```

## Android builds with EAS

The app is configured for EAS in `eas.json` and has Sri Samardh-branded icon
assets. Before publishing, sign in to Expo, confirm the Android package
identifier in `app.json`, and set the EAS project ID by running
`npx eas-cli@latest init`.

Create a sideloadable APK for owner testing:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

Create a Play Store Android App Bundle:

```powershell
npx eas-cli@latest build --platform android --profile production
```

Download and test the EAS artifact before submission. Play Console account,
store listing, privacy policy, screenshots, age/content declarations, and
testing-track requirements must be completed by the owner. Never publish until
the catalog contains verified prices and stock and the pickup flow is tested.
See [`../DEPLOYMENT.md`](../DEPLOYMENT.md) for the Play Store
submission flow and full release checklist.

## Security and operations

- The Supabase anon key is public; database RLS is the security boundary.
- Customer orders are created by the `place_order` RPC, which validates
  current stock/prices and computes the order total server-side.
- Order tracking requires the UUID, matching checkout email, and phone.
- Groq credentials and chat rate limiting stay in the Next.js server.
- Cigarettes and tobacco are not listed or purchasable in the app.
