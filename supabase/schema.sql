create extension if not exists pgcrypto;

create type public.order_status as enum (
  'pending_verification', 'confirmed', 'transferred', 'rejected'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  venue text not null,
  cover_image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.ticket_tiers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  price_kes integer not null check (price_kes > 0),
  stock_total integer not null check (stock_total >= 0),
  reserved_count integer not null default 0 check (reserved_count >= 0),
  sold_count integer not null default 0 check (sold_count >= 0),
  created_at timestamptz not null default now(),
  unique (event_id, name),
  check (reserved_count + sold_count <= stock_total)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  buyer_full_name text not null,
  buyer_email text not null,
  buyer_phone text not null,
  tier_id uuid not null references public.ticket_tiers(id) on delete restrict,
  quantity integer not null check (quantity between 1 and 10),
  unit_price_kes integer not null check (unit_price_kes > 0),
  total_kes integer generated always as (quantity * unit_price_kes) stored,
  recipient_name text not null,
  recipient_email text not null,
  mpesa_message text not null,
  mpesa_code text,
  status public.order_status not null default 'pending_verification',
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index orders_mpesa_code_unique on public.orders (upper(mpesa_code))
  where mpesa_code is not null and length(trim(mpesa_code)) > 0;
create unique index orders_mpesa_message_unique on public.orders (encode(digest(lower(trim(mpesa_message)), 'sha256'), 'hex'));
create index orders_user_created on public.orders(user_id, created_at desc);
create index orders_status_created on public.orders(status, created_at);

create table public.store_settings (
  id integer primary key default 1 check (id = 1),
  mpesa_payment_number text not null default '',
  mpesa_account_name text not null default '',
  admin_whatsapp_number text not null default '',
  admin_support_phone text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (1) on conflict do nothing;

create function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function public.create_profile_for_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), 'Customer'),
    coalesce(nullif(new.raw_user_meta_data->>'phone', ''), '')
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users for each row execute procedure public.create_profile_for_user();

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.ticket_tiers enable row level security;
alter table public.orders enable row level security;
alter table public.store_settings enable row level security;

grant select, update on public.profiles to authenticated;
grant select on public.events, public.ticket_tiers, public.store_settings to anon, authenticated;
grant insert, update, delete on public.events, public.ticket_tiers, public.store_settings to authenticated;
grant select on public.orders to authenticated;

create policy "Profiles view self or admin" on public.profiles for select
  using (id = (select auth.uid()) or public.is_admin());
create policy "Users update own profile" on public.profiles for update
  using (id = (select auth.uid())) with check (id = (select auth.uid()) and role = 'customer');
create policy "Admins manage profiles" on public.profiles for all
  using (public.is_admin()) with check (public.is_admin());

create policy "Public read active events" on public.events for select using (active or public.is_admin());
create policy "Admins manage events" on public.events for all
  using (public.is_admin()) with check (public.is_admin());

create policy "Public read tiers for active events" on public.ticket_tiers for select
  using (exists (select 1 from public.events e where e.id = event_id and (e.active or public.is_admin())));
create policy "Admins manage tiers" on public.ticket_tiers for all
  using (public.is_admin()) with check (public.is_admin());

create policy "Users view own orders" on public.orders for select
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "Admins manage orders" on public.orders for all
  using (public.is_admin()) with check (public.is_admin());

create policy "Public read store settings" on public.store_settings for select using (true);
create policy "Admins manage store settings" on public.store_settings for all
  using (public.is_admin()) with check (public.is_admin());

revoke insert, update, delete on public.orders from anon, authenticated;

create function public.place_order(
  p_tier_id uuid,
  p_quantity integer,
  p_recipient_name text,
  p_recipient_email text,
  p_mpesa_message text,
  p_terms_accepted boolean,
  p_mpesa_code text default null
)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_price integer;
  v_buyer_name text;
  v_buyer_email text;
  v_buyer_phone text;
begin
  if v_user_id is null then raise exception 'Sign in to place an order'; end if;
  if p_terms_accepted is distinct from true then raise exception 'Accept the Terms of Service and Privacy Policy to continue'; end if;
  if p_quantity < 1 or p_quantity > 10 then raise exception 'Quantity must be between 1 and 10'; end if;
  if length(trim(p_recipient_name)) < 2 or length(trim(p_recipient_email)) < 5
    or p_recipient_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
    then raise exception 'Enter valid recipient details'; end if;
  if length(trim(p_mpesa_message)) < 8 then raise exception 'Paste the full M-Pesa confirmation message'; end if;
  if nullif(trim(p_mpesa_code), '') is not null and length(trim(p_mpesa_code)) < 5
    then raise exception 'Enter a valid M-Pesa code'; end if;

  select p.full_name, p.phone, u.email into v_buyer_name, v_buyer_phone, v_buyer_email
    from public.profiles p join auth.users u on u.id = p.id where p.id = v_user_id;
  if v_buyer_name is null or v_buyer_email is null then raise exception 'Complete your account profile before ordering'; end if;

  update public.ticket_tiers tt
    set reserved_count = tt.reserved_count + p_quantity
    where tt.id = p_tier_id
      and tt.stock_total - tt.reserved_count - tt.sold_count >= p_quantity
      and exists (select 1 from public.events e where e.id = tt.event_id and e.active)
    returning tt.price_kes into v_price;
  if not found then raise exception 'This ticket tier is sold out or unavailable'; end if;

  insert into public.orders (
    user_id, buyer_full_name, buyer_email, buyer_phone, tier_id, quantity, unit_price_kes, recipient_name, recipient_email,
    mpesa_message, mpesa_code
  ) values (
    v_user_id, v_buyer_name, v_buyer_email, v_buyer_phone, p_tier_id, p_quantity, v_price, trim(p_recipient_name),
    lower(trim(p_recipient_email)), trim(p_mpesa_message), nullif(upper(trim(p_mpesa_code)), '')
  ) returning id into v_order_id;
  return v_order_id;
exception
  when unique_violation then raise exception 'This M-Pesa confirmation message or code has already been used';
end;
$$;
revoke all on function public.place_order(uuid, integer, text, text, text, boolean, text) from public, anon;
grant execute on function public.place_order(uuid, integer, text, text, text, boolean, text) to authenticated;

create function public.admin_update_order(
  p_order_id uuid,
  p_status public.order_status,
  p_rejection_reason text default null
)
returns void language plpgsql security definer set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status = p_status then return; end if;

  if v_order.status = 'pending_verification' and p_status = 'confirmed' then
    update public.ticket_tiers set reserved_count = reserved_count - v_order.quantity,
      sold_count = sold_count + v_order.quantity where id = v_order.tier_id;
  elsif v_order.status = 'pending_verification' and p_status = 'rejected' then
    update public.ticket_tiers set reserved_count = reserved_count - v_order.quantity
      where id = v_order.tier_id;
  elsif v_order.status = 'confirmed' and p_status = 'transferred' then
    null;
  else
    raise exception 'Invalid order status transition';
  end if;

  update public.orders set status = p_status,
    rejection_reason = case when p_status = 'rejected' then nullif(trim(p_rejection_reason), '') else null end,
    updated_at = now()
    where id = p_order_id;
end;
$$;
revoke all on function public.admin_update_order(uuid, public.order_status, text) from public, anon;
grant execute on function public.admin_update_order(uuid, public.order_status, text) to authenticated;
