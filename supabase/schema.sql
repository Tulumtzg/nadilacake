-- Nadila Sweetcake — skema Supabase
-- Cara pakai: Supabase -> SQL Editor -> New query -> tempel seluruh file -> Run.

-- ============ PESANAN ============
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  order_code text not null unique,
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  phone text not null check (char_length(phone) between 8 and 20),
  delivery_date date,
  address text not null check (char_length(address) between 5 and 500),
  note text check (note is null or char_length(note) <= 500),
  payment text not null check (payment in ('QRIS', 'COD')),
  total integer not null check (total > 0),
  items jsonb not null check (
    jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) between 1 and 50
  ),
  status text not null default 'baru'
    check (status in ('baru', 'dikonfirmasi', 'dibayar', 'selesai', 'batal'))
);

alter table public.orders enable row level security;

drop policy if exists "orders_insert_public" on public.orders;
create policy "orders_insert_public"
  on public.orders for insert
  to anon, authenticated
  with check (status = 'baru');

-- Sengaja tidak ada policy SELECT untuk anon:
-- pembeli tidak bisa membaca pesanan orang lain.
-- Admin melihat pesanan lewat Table Editor.

-- ============ ULASAN ============
create table if not exists public.reviews (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  reviewer text check (reviewer is null or char_length(reviewer) <= 50),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 5 and 600),
  approved boolean not null default false
);

alter table public.reviews enable row level security;

drop policy if exists "reviews_read_approved" on public.reviews;
create policy "reviews_read_approved"
  on public.reviews for select
  to anon, authenticated
  using (approved = true);

drop policy if exists "reviews_insert_public" on public.reviews;
create policy "reviews_insert_public"
  on public.reviews for insert
  to anon, authenticated
  with check (approved = false);

-- ============ IZIN & INDEX ============
grant insert on public.orders to anon, authenticated;
grant select, insert on public.reviews to anon, authenticated;
grant usage, select on sequence public.orders_id_seq to anon, authenticated;
grant usage, select on sequence public.reviews_id_seq to anon, authenticated;

create index if not exists orders_created_at_idx
  on public.orders (created_at desc);
create index if not exists reviews_approved_created_idx
  on public.reviews (approved, created_at desc);

-- ============ CATATAN ADMIN ============
-- 1. Pesanan baru masuk dengan status "baru".
-- 2. Ubah status setelah dicek: dikonfirmasi / dibayar / selesai / batal.
-- 3. Ulasan baru masuk dengan approved = false.
--    Setujui dengan mengubah approved menjadi true di Table Editor.
