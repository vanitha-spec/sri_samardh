-- Upgrade the existing delivery schema to pickup-only ordering.
begin;

alter table public.customers add column if not exists email text;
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

drop function if exists public.place_order(text, text, text, jsonb, text, text, text);
drop function if exists public.place_order(text, text, text, jsonb, text, text);
drop function if exists public.track_order(uuid, text);
drop function if exists public.track_order(uuid, text, text);

create function public.place_order(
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

create function public.track_order(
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

revoke all on function public.place_order(text, text, text, jsonb, text, text) from public;
grant execute on function public.place_order(text, text, text, jsonb, text, text)
  to anon, authenticated;
revoke all on function public.track_order(uuid, text, text) from public;
grant execute on function public.track_order(uuid, text, text) to anon, authenticated;

commit;
