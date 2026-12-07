create extension if not exists pgcrypto with schema extensions;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  category_id uuid not null references public.categories(id) on delete restrict,
  price numeric(10, 2) check (price is null or price >= 0),
  size_variant text not null default '',
  unit text not null default 'piece',
  image_url text,
  in_stock boolean not null default false,
  is_signature boolean not null default false,
  description text,
  synonyms text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, name, size_variant)
);

create index if not exists products_category_stock_idx
  on public.products (category_id, in_stock);
create index if not exists products_name_search_idx
  on public.products using gin (to_tsvector('simple', name));

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  email text not null check (char_length(btrim(email)) between 3 and 254),
  phone text not null unique check (phone ~ '^[0-9]{10,13}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.customers add column if not exists email text;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null check (char_length(btrim(customer_name)) between 1 and 120),
  email text not null check (char_length(btrim(email)) between 3 and 254),
  phone text not null check (phone ~ '^[0-9]{10,13}$'),
  notes text check (notes is null or char_length(notes) <= 1000),
  status text not null default 'new',
  payment_method text not null default 'cash_at_pickup',
  total numeric(10, 2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders add column if not exists email text;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in (
    'new', 'accepted', 'ready_for_pickup', 'picked_up', 'cancelled',
    'out_for_delivery', 'delivered'
  ));
alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in (
    'cash_at_pickup', 'upi_at_pickup', 'cash_on_delivery', 'upi_on_delivery'
  ));
alter table public.orders alter column payment_method set default 'cash_at_pickup';

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'orders'
      and column_name = 'address'
  ) then
    execute 'alter table public.orders alter column address drop not null';
  end if;
end;
$$;

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_created_at_idx on public.orders (status, created_at desc);

do $$
begin
  alter publication supabase_realtime add table public.orders;
exception
  when duplicate_object then null;
end;
$$;

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  size_variant text not null default '',
  unit text not null,
  quantity integer not null check (quantity between 1 and 99),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);

create table if not exists public.chat_rate_limits (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);

create index if not exists chat_rate_limits_window_idx
  on public.chat_rate_limits (window_started_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.chat_rate_limits enable row level security;

drop policy if exists "Categories are readable by everyone" on public.categories;
create policy "Categories are readable by everyone"
  on public.categories for select to anon, authenticated
  using (true);

drop policy if exists "Products are readable by everyone" on public.products;
create policy "Products are readable by everyone"
  on public.products for select to anon, authenticated
  using (true);

drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products"
  on public.products for insert to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products"
  on public.products for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products"
  on public.products for delete to authenticated
  using (public.is_admin());

drop policy if exists "Admins can read customers" on public.customers;
create policy "Admins can read customers"
  on public.customers for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins can read orders" on public.orders;
create policy "Admins can read orders"
  on public.orders for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update orders"
  on public.orders for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can read order items" on public.order_items;
create policy "Admins can read order items"
  on public.order_items for select to authenticated
  using (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.customers to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;
revoke all on public.chat_rate_limits from public, anon, authenticated;

drop function if exists public.place_order(text, text, text, jsonb, text, text, text);

create or replace function public.place_order(
  p_customer_name text,
  p_email text,
  p_phone text,
  p_items jsonb,
  p_notes text default null,
  p_payment_method text default 'cash_at_pickup'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_phone text;
  v_customer_id uuid;
  v_order_id uuid;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_product_name text;
  v_variant text;
  v_unit text;
  v_price numeric(10, 2);
  v_total numeric(10, 2) := 0;
  v_item_count integer := 0;
begin
  if p_customer_name is null or char_length(btrim(p_customer_name)) not between 1 and 120 then
    raise exception 'Enter a valid customer name.';
  end if;

  v_email := lower(btrim(coalesce(p_email, '')));
  if char_length(v_email) not between 3 and 254
     or v_email !~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Enter a valid email address.';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if char_length(v_phone) not between 10 and 13 then
    raise exception 'Enter a valid phone number.';
  end if;

  if p_notes is not null and char_length(p_notes) > 1000 then
    raise exception 'Order notes are too long.';
  end if;
  if p_payment_method is null
     or p_payment_method not in ('cash_at_pickup', 'upi_at_pickup') then
    raise exception 'Choose cash or UPI at the store.';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'An order must contain between 1 and 30 items.';
  end if;
  if jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'An order must contain between 1 and 30 items.';
  end if;

  insert into public.customers (name, email, phone)
  values (btrim(p_customer_name), v_email, v_phone)
  on conflict (phone) do update
    set name = excluded.name, email = excluded.email
  returning id into v_customer_id;

  insert into public.orders (
    customer_id, customer_name, email, phone, notes, payment_method
  )
  values (
    v_customer_id,
    btrim(p_customer_name),
    v_email,
    v_phone,
    nullif(btrim(coalesce(p_notes, '')), ''),
    p_payment_method
  )
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_item_count := v_item_count + 1;
    if jsonb_typeof(v_item) is distinct from 'object'
       or coalesce(v_item ->> 'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(v_item ->> 'quantity', '') !~ '^[0-9]{1,2}$' then
      raise exception 'An order item is invalid.';
    end if;

    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity not between 1 and 99 then
      raise exception 'Item quantity must be between 1 and 99.';
    end if;

    select name, size_variant, unit, price
      into v_product_name, v_variant, v_unit, v_price
      from public.products
      where id = v_product_id and in_stock and price is not null
      for share;

    if not found then
      raise exception 'An item is unavailable or has no confirmed price.';
    end if;

    insert into public.order_items (
      order_id, product_id, product_name, size_variant, unit, quantity, unit_price
    )
    values (
      v_order_id, v_product_id, v_product_name, v_variant, v_unit, v_quantity, v_price
    );
    v_total := v_total + (v_price * v_quantity);
  end loop;

  if v_item_count = 0 then
    raise exception 'An order must contain at least one item.';
  end if;

  update public.orders set total = v_total where id = v_order_id;
  return v_order_id;
end;
$$;

drop function if exists public.track_order(uuid, text);

create or replace function public.track_order(
  p_order_id uuid,
  p_email text,
  p_phone text
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id,
    'status', o.status,
    'total', o.total,
    'created_at', o.created_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', oi.product_name,
        'variant', oi.size_variant,
        'quantity', oi.quantity,
        'unit_price', oi.unit_price
      ) order by oi.created_at, oi.id)
      from public.order_items oi
      where oi.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  where o.id = p_order_id
    and char_length(btrim(coalesce(p_email, ''))) <= 254
    and lower(btrim(o.email)) = lower(btrim(coalesce(p_email, '')))
    and o.phone = regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
  limit 1;
$$;

create or replace function public.consume_chat_rate_limit(p_key_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid rate-limit key.';
  end if;

  insert into public.chat_rate_limits (key_hash, window_started_at, request_count)
  values (p_key_hash, now(), 1)
  on conflict (key_hash) do update
  set window_started_at = case
        when public.chat_rate_limits.window_started_at <= now() - interval '1 minute'
          then now()
        else public.chat_rate_limits.window_started_at
      end,
      request_count = case
        when public.chat_rate_limits.window_started_at <= now() - interval '1 minute'
          then 1
        else public.chat_rate_limits.request_count + 1
      end
  returning request_count into v_count;

  if mod(extract(epoch from now())::bigint, 300) = 0 then
    delete from public.chat_rate_limits
    where window_started_at < now() - interval '24 hours';
  end if;

  return v_count <= 20;
end;
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.place_order(text, text, text, jsonb, text, text) from public;
grant execute on function public.place_order(text, text, text, jsonb, text, text)
  to anon, authenticated;
revoke all on function public.track_order(uuid, text, text) from public;
grant execute on function public.track_order(uuid, text, text) to anon, authenticated;
revoke all on function public.consume_chat_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_chat_rate_limit(text) to service_role;
