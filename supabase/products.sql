-- Nadila Sweetcake — katalog produk di Supabase
-- Cara pakai: Supabase -> SQL Editor -> New query -> tempel seluruh file -> Run.
-- Aman dijalankan berulang.

create table if not exists public.products (
  id text primary key,
  name text not null check (char_length(name) between 2 and 80),
  price integer not null check (price > 0),
  category text not null default 'Lainnya',
  tags jsonb not null default '[]'::jsonb,
  label text,
  description text,
  image text,
  alt text,
  sort_order integer not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

-- Pengunjung hanya boleh membaca produk yang aktif.
drop policy if exists "products_read_active" on public.products;
create policy "products_read_active"
  on public.products for select
  to anon, authenticated
  using (active = true);

-- Tidak ada policy INSERT/UPDATE/DELETE untuk anon.
-- Kamu mengubah produk lewat dashboard (Table Editor), yang memakai kunci admin.

grant select on public.products to anon, authenticated;

-- Isi awal: 6 produk yang sekarang tampil di website.
-- on conflict do nothing -> harga yang sudah kamu ubah tidak tertimpa.
insert into public.products (id, name, price, category, tags, label, description, image, alt, sort_order)
values
  ('chocolate-dream', 'Chocolate Dream', 285000, 'Cokelat', '["Favorit","Cokelat"]'::jsonb, 'Best seller', 'Cokelat lembut, ganache premium', 'images/chocolate-dream.jpg', 'Kue ulang tahun cokelat dengan dekorasi krim', 10),
  ('berry-bliss', 'Berry Bliss', 310000, 'Buah', '["Favorit","Buah"]'::jsonb, 'Favorit', 'Vanila, krim ringan & buah beri', 'images/berry-bliss.jpg', 'Kue ulang tahun dengan krim dan buah beri', 20),
  ('matcha-strawberry', 'Matcha Strawberry', 320000, 'Buah', '["Buah"]'::jsonb, 'Seasonal', 'Matcha harum bertemu stroberi segar', 'images/matcha-strawberry.jpg', 'Kue cantik dengan hiasan buah segar', 30),
  ('red-velvet', 'Red Velvet', 340000, 'Cokelat', '["Favorit","Cokelat"]'::jsonb, 'Paling dicinta', 'Red velvet klasik, cream cheese', 'images/red-velvet.jpg', 'Kue red velvet berlapis krim', 40),
  ('bento-cake', 'Bento Cake', 145000, 'Mini cake', '["Mini cake"]'::jsonb, 'Little joy', 'Mini cake personal, mulai 10 cm', 'images/bento-cake.jpg', 'Mini cake untuk hadiah dan perayaan kecil', 50),
  ('black-forest', 'Black Forest', 295000, 'Cokelat', '["Cokelat"]'::jsonb, 'Klasik', 'Cokelat, ceri & krim klasik', 'images/black-forest.jpg', 'Black forest cake dengan topping ceri', 60)
on conflict (id) do nothing;

-- updated_at otomatis saat baris diubah.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists products_touch_updated_at on public.products;
create trigger products_touch_updated_at
  before update on public.products
  for each row execute function public.touch_updated_at();

-- Tempat foto produk: bucket publik "produk".
-- Unggah lewat Supabase -> Storage -> produk -> Upload file.
-- Salin Public URL, tempel ke kolom image.
insert into storage.buckets (id, name, public)
values ('produk', 'produk', true)
on conflict (id) do nothing;

-- Setelah jalan, cek dengan:
-- select id, name, price, active, image from public.products order by sort_order;
