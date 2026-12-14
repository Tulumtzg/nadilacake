# Supabase — sudah tersambung

Project: `qxyxzfhenxjdpqhtmtxx` (region Singapore, plan Free)

Website memakai **REST Supabase langsung** (tanpa SDK), dengan kunci publik
yang memang aman dipasang di frontend. Kunci rahasia tidak pernah dipakai.

## Yang sudah jalan

- **Pesanan** dari form checkout masuk ke tabel `orders` dengan status `baru`.
- **Ulasan** masuk ke tabel `reviews` dengan `approved = false`.
- Pembeli **tidak bisa membaca** pesanan siapa pun, karena tidak ada izin SELECT.
- Ulasan hanya tampil kalau `approved = true`.

Kalau server tidak bisa dihubungi, pesanan/ulasan disimpan di browser sebagai
cadangan, dan panel sukses memberi tahu bahwa pesanan belum terkirim.

## Melihat pesanan

Buka **Table Editor → orders**, urutkan `created_at` terbaru.

Ubah kolom `status` sesuai proses:

`baru` → `dikonfirmasi` → `dibayar` → `selesai`

atau `batal`.

## Menyetujui ulasan

**Table Editor → reviews** → ubah `approved` menjadi `true`.
Ulasan langsung muncul di website (muat ulang halaman).

## Hapus baris uji

Saat pemasangan, ada dua baris uji. Jalankan di **SQL Editor**:

```sql
delete from public.orders where order_code = 'NS-TESKONEKSI';
delete from public.reviews where reviewer = 'Tes Koneksi';
```

## Kalau perlu memasang ulang

Jalankan `schema.sql` di **SQL Editor**. Skrip itu aman dijalankan berulang
(memakai `create table if not exists` dan `drop policy if exists`).

## Catatan keamanan

- `sb_publishable_...` boleh ada di `app.js`.
- Jangan pernah menaruh `sb_secret_...` / `service_role` di website.
- Form publik bisa diisi robot. Kalau mulai spam, tambahkan captcha
  (misalnya Cloudflare Turnstile) atau pindahkan insert ke Edge Function.
- QRIS masih eksperimen: nominal terkunci di kode, tetapi pembayaran belum
  terverifikasi otomatis. Verifikasi sungguhan perlu gateway resmi
  (Midtrans/Xendit/Duitku) lewat Edge Function + webhook.
