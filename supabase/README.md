# Sri Samardh - Supabase phase

This folder is phase 1 of the ordering-system build: database schema, access
policies, order/tracking RPCs, and an editable starter catalog.

## Set up the database

1. Create a Supabase project and save its database password somewhere private.
2. In the Supabase Dashboard, open **SQL Editor**.
3. For a new project, run `schema.sql`, then `seed.sql`.
4. If the project already uses the previous delivery schema, run
   `migrations/20260603000000_pickup_orders.sql` before deploying this version.
   Existing address/landmark columns and values are retained for history, but
   new orders no longer request or save delivery addresses.
5. In **Table Editor**, confirm the nine categories and starter products exist.

Every seeded product deliberately has a blank price and `in_stock = false`.
The request did not include prices or a confirmed stock list, so this avoids
publishing invented prices or availability. Enter the real prices and stock
status before enabling ordering. The signature drink description says "no
refined sugar added; sweetened with jaggery" rather than claiming jaggery has
no sugar.

## Security notes

- Anonymous visitors can read the catalog. Only a signed-in user whose trusted
  Supabase `app_metadata.role` is `admin` can manage products or read/update
  orders and customer records.
- Never grant the admin role through editable `user_metadata` or from a client
  app. Assign it only from a trusted server using Supabase's Admin API.
- Customers cannot insert an order by directly writing the orders tables.
  The `place_order` RPC validates order fields, looks up the current product
  price and stock, computes the total in the database, and creates the order
  atomically.
- Pickup orders store the customer's name, email, phone, selected payment
  method, item list, and optional note. Order and customer records are readable
  only by the admin; no public shop phone number or email is exposed.
- `track_order` returns an order only when the UUID, matching email, and
  matching phone number are supplied.
- The chat rate-limit table is private, and its RPC can be executed only with
  the server-side service-role key. The API stores an HMAC of the client IP,
  not the raw address, and applies a 20-requests-per-minute limit.
- These controls do not replace additional order-abuse protection and
  operational monitoring.
- Do not add cigarettes or other tobacco to the digital product catalog.

## RPC inputs

`place_order` accepts `p_customer_name`, `p_email`, `p_phone`, and `p_items`
(a JSON array of `{ "product_id": "uuid", "quantity": 1 }` objects). Optional
values are `p_notes` and `p_payment_method`, which must be `cash_at_pickup` or
`upi_at_pickup`. It returns the new order UUID.

`track_order` accepts `p_order_id`, `p_email`, and `p_phone`. It returns order
status, total, time, and item summary, or `null` when the details do not match.

## Admin role provisioning

Create the owner's Supabase Auth user first. Then, from a trusted server or
one-off private administrative script using the service-role key, set that
user's `app_metadata` to include `{ "role": "admin" }`. Never put the
service-role key in the website, mobile app, `.env.example`, or a public
repository. The owner can then sign in at `/admin` to manage products and
orders. The admin dashboard checks the `is_admin()` database function, while
Row Level Security remains the actual data-access boundary.

## Shop details to confirm before launch

Before launch, confirm product prices and availability, shop timings, and any
minimum order policy. The public site displays the provided location
“Jayanagar, Bhagyanagar, KPHB, Hyderabad, Telangana 500072”; add a more precise
street address only after confirming it. The app does not send order emails;
the submitted customer email is visible in the protected admin queue.
