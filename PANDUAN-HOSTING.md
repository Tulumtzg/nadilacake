# Panduan hosting + update produk tanpa buka kode

Website: **https://nadilacake.my.id**

Tujuan: situs tampil gratis, produk/harga/foto bisa diubah dari HP, dan
pesanan/ulasan tersimpan di database.

Susunan yang dipakai:

| Bagian | Layanan | Biaya |
| --- | --- | --- |
| File website & riwayat perubahan | GitHub, repo publik `Tulumtzg/nadilacake` | Gratis |
| Hosting website | GitHub Pages | Gratis |
| Domain | `nadilacake.my.id` | Sesuai registrar |
| Database produk, pesanan, ulasan | Supabase (Singapore) | Gratis |
| Foto produk | Supabase Storage, bucket `produk` | Gratis 1 GB |
| Cadangan katalog | `products.json` + Pages CMS | Gratis |

Alur kerjanya:

```
Table Editor -> tabel products -> website berubah setelah muat ulang (tanpa deploy)

Form checkout -> tabel orders
Form ulasan   -> tabel reviews (tampil setelah approved = true)
```

---

## 1. Mengubah produk dan harga

Buka **Supabase → Table Editor → products**.

Kolom penting:

- `id` — jangan diubah setelah produk pernah masuk keranjang.
- `name` — nama produk.
- `price` — angka rupiah tanpa titik. `285000`, bukan `Rp 285.000`.
- `category` — `Cokelat`, `Buah`, `Mini cake`, atau teks lain.
- `tags` — daftar tag, contoh `["Favorit","Cokelat"]`.
- `label` — tulisan kecil di kartu, contoh `Best seller`.
- `description` — satu kalimat pendek.
- `image` — `images/nama-file.jpg` atau URL dari Supabase Storage.
- `sort_order` — urutan tampil, kecil dulu.
- `active` — `true` tampil, `false` disembunyikan.

Setelah **Save**, buka website dan muat ulang. Tidak perlu commit atau deploy.

### Menambah produk

**Table Editor → products → Insert row**, isi kolom di atas, lalu Save.

### Mengganti foto

1. Supabase → **Storage → produk → Upload file**
2. Klik file yang diunggah, copy **Public URL**
3. Tempel URL itu ke kolom `image`
4. Save

Foto lama di folder `images/` tetap bisa dipakai, tidak perlu dipindah.

---

## 2. Melihat pesanan masuk

Buka **Table Editor → orders**, urutkan `created_at` terbaru.

Ubah kolom `status`:

`baru` → `dikonfirmasi` → `dibayar` → `selesai`, atau `batal`.

Pembeli tidak bisa membaca pesanan orang lain. Daftar pesanan hanya terlihat
olehmu lewat dashboard. Supabase belum mengirim notifikasi otomatis.

---

## 3. Menyetujui ulasan

**Table Editor → reviews** → ubah `approved` menjadi `true`.
Muat ulang website, ulasan langsung tampil.

---

## 4. Kapan memakai Pages CMS

Katalog utama sekarang dari Supabase. `products.json` hanya cadangan kalau
database tidak bisa dihubungi. Pages CMS masih bisa dipakai untuk mengubah
cadangan itu, tetapi perubahan di sana **tidak** mengubah website selama
Supabase aktif.

---

## 5. Batas gratis (perkiraan)

- GitHub Pages: gratis untuk repo publik, ukuran situs ± 1 GB.
- Supabase Free: 500 MB database, 1 GB Storage, 5 GB bandwidth/bulan.
  Proyek bisa di-pause kalau lama tidak dipakai — buka dashboard untuk
  mengaktifkan lagi.
- Pages CMS: gratis untuk repo publik.

---

## 6. Yang belum aktif (jangan diklaim sudah jalan)

- **QRIS belum terverifikasi otomatis.** Nominal terkunci di kode QR, tetapi
  status pembayaran tidak dicek sistem. Verifikasi resmi butuh gateway
  (Midtrans/Xendit/Duitku) + webhook.
- **Tidak ada notifikasi pesanan.** Kamu perlu membuka dashboard Supabase.
- **Kontak belum resmi.** Nomor WhatsApp dan area layanan masih placeholder.
- **Form publik bisa diisi robot.** Kalau mulai spam, tambahkan captcha
  (Cloudflare Turnstile) atau pindahkan insert ke Edge Function.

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
