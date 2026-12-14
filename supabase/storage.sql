-- Bucket foto produk: publik untuk dibaca, unggah lewat dashboard.
-- Supabase -> SQL Editor -> New query -> tempel -> Run.
-- Kalau bagian policy error, bucket tetap dibuat; policy bisa diatur di menu Storage -> Policies.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'produk', 'produk', true, 5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "produk_baca_publik" on storage.objects;
create policy "produk_baca_publik"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'produk');

-- Cek hasil:
select id, name, public from storage.buckets where id = 'produk';
