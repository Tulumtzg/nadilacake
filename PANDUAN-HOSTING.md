# Panduan hosting + update produk tanpa buka kode

Website: **https://nadilacake.my.id**

Tujuan: situs tampil gratis, harga/produk/foto bisa diubah dari HP lewat form,
dan pesanan/ulasan tersimpan di database.

Susunan yang dipakai:

| Bagian | Layanan | Biaya |
| --- | --- | --- |
| File website & riwayat perubahan | GitHub, repo publik `Tulumtzg/nadilacake` | Gratis |
| Hosting website | GitHub Pages | Gratis |
| Domain | `nadilacake.my.id` | Sesuai registrar |
| Panel edit produk | Pages CMS (`app.pagescms.org`) | Gratis untuk repo publik |
| Database pesanan & ulasan | Supabase (Singapore) | Gratis |

Alur kerjanya:

```
Pages CMS  ->  commit products.json ke GitHub  ->  GitHub Pages tayang (± 1 menit)

Form checkout  ->  Supabase tabel orders   (terlihat di Table Editor)
Form ulasan    ->  Supabase tabel reviews  (tampil setelah approved = true)
```

---

## 1. File penting di repo

```
index.html          tampilan halaman
style.css           semua gaya
app.js              logika keranjang, checkout, QRIS, ulasan, Supabase
products.json       daftar produk & harga
images/             foto produk + images/qris.png
vendor/qrcode.js    pembuat QR (lokal, tanpa CDN)
.pages.yml          pengaturan panel CMS
CNAME               domain nadilacake.my.id
supabase/schema.sql tabel + aturan keamanan database
```

---

## 2. Mengubah produk lewat Pages CMS

1. Buka `app.pagescms.org`, masuk dengan GitHub.
2. Pilih repo `nadilacake`.
3. Buka menu **Produk & Harga**.
4. Ubah harga/nama/kategori/foto, atau **Add item** untuk produk baru.
5. Klik **Save**. Tunggu ± 1 menit, lalu muat ulang website.

Aturan penting:

- **Harga**: angka saja. `285000`, bukan `Rp 285.000`.
- **ID**: biarkan kosong. Jangan ubah ID produk yang sudah pernah masuk keranjang.
- **Kategori**: `Cokelat`, `Buah`, `Mini cake`. Kategori baru harus ditambahkan
  dulu di `.pages.yml` (bagian `options.values`).
- **Foto**: unggah ke folder `images/`. Lebar ± 1200 px, ukuran < 300 KB.

---

## 3. Melihat pesanan masuk

Buka **Supabase → Table Editor → orders**, urutkan `created_at` terbaru.

Ubah kolom `status` mengikuti proses:

`baru` → `dikonfirmasi` → `dibayar` → `selesai`, atau `batal`.

Pembeli **tidak bisa** membaca pesanan orang lain. Yang menyimpan hanya form
publik; daftar pesanan hanya terlihat olehmu lewat dashboard.

Supabase tidak mengirim notifikasi otomatis. Kalau ingin dapat email/WhatsApp
saat ada pesanan, itu perlu ditambahkan terpisah.

---

## 4. Menyetujui ulasan

**Supabase → Table Editor → reviews** → ubah `approved` menjadi `true`.
Muat ulang website, ulasan langsung tampil.

Ulasan yang belum disetujui tidak terlihat oleh pengunjung.

---

## 5. Batas gratis (perkiraan)

- GitHub Pages: gratis untuk repo publik, ukuran situs ± 1 GB.
- Supabase Free: 500 MB database, 5 GB bandwidth/bulan. Proyek bisa
  di-pause kalau lama tidak dipakai — buka dashboard untuk mengaktifkan lagi.
- Pages CMS: gratis untuk repo publik.

---

## 6. Yang belum aktif (jangan diklaim sudah jalan)

- **QRIS belum terverifikasi otomatis.** Nominal memang terkunci di kode QR,
  tetapi status pembayaran tidak dicek sistem. Verifikasi resmi butuh gateway
  (Midtrans/Xendit/Duitku) + webhook.
- **Tidak ada notifikasi pesanan.** Kamu perlu membuka dashboard Supabase.
- **Kontak belum resmi.** Nomor WhatsApp dan area layanan masih placeholder.
- **Spam form mungkin.** Form publik bisa diisi robot. Kalau mulai terjadi,
  tambahkan captcha (Cloudflare Turnstile) atau pindahkan ke Edge Function.

---

## 7. Checklist sebelum dipromosikan

- [ ] Semua harga sudah harga resmi.
- [ ] Semua foto milik sendiri / berizin.
- [ ] Nama, deskripsi, dan klaim produk sudah disetujui pemilik.
- [ ] Nomor WhatsApp dan area layanan sudah diisi.
- [ ] Teks "DEMO WEBSITE" di bagian atas dihapus setelah data asli masuk.
- [ ] Kebijakan antar/pickup dan ongkir dijelaskan.
- [ ] QRIS ditandai "belum terverifikasi" atau diganti gateway resmi.
- [ ] Uji satu pesanan dan satu ulasan dari HP, lalu hapus baris uji.
