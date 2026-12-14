# Nadila Sweetcake — toko kue statis

Website toko kue ulang tahun berbahasa Indonesia untuk `nadilacake.my.id`.
Statis sepenuhnya (HTML/CSS/JS tanpa build step), bisa di-hosting gratis.

## Struktur

```
index.html          halaman toko
style.css           tampilan
app.js              logika katalog, keranjang, checkout demo, ulasan demo
products.json       DATA PRODUK & HARGA — edit di sini, bukan di app.js
images/             foto produk (diunggah lewat Pages CMS)
.pages.yml          pengaturan panel admin Pages CMS
_headers            pengaturan cache Cloudflare Pages
PANDUAN-HOSTING.md  langkah hosting + update produk dari HP
```

## Menjalankan di HP / Termux

```sh
cd ~/storage/shared/Documents/NadilaCake
python3 -m http.server 8123 --bind 127.0.0.1
```

Buka `http://127.0.0.1:8123/` di browser perangkat yang sama.
Jangan buka `index.html` langsung lewat `file://` — katalog akan gagal dimuat
karena browser memblokir `fetch` untuk file lokal.

## Mengubah produk dan harga

- **Cara mudah:** panel Pages CMS (lihat `PANDUAN-HOSTING.md`).
- **Cara manual:** edit `products.json`, ubah `price` (angka rupiah tanpa titik,
  misal `325000`) atau tambahkan objek baru di `products`.
  `app.js` menerima angka maupun teks seperti `"Rp 325.000"`.
- Foto: taruh di `images/`, isi `image` dengan `images/nama-file.jpg`.
  Jika `image` kosong, kartu menampilkan placeholder "Foto segera hadir".

## Yang berfungsi

- Landing page responsif, katalog, filter kategori otomatis dari data produk.
- Keranjang + ubah jumlah, total, dan penyimpanan `localStorage`.
- Form checkout demo dengan pilihan QRIS/COD, validasi, ringkasan yang bisa disalin.
- Form ulasan demo (bintang 1–5 + komentar), tersimpan di perangkat pengulas.

## Yang belum ada (jangan dianggap aktif)

- Pesanan **tidak** dikirim ke toko: hanya tersimpan di browser pembeli.
- QRIS **belum aktif**: tidak ada QR merchant, tidak ada verifikasi pembayaran.
- Ulasan **belum publik**: hanya tampil di browser pengulas.
- Belum ada backend, admin pesanan, WhatsApp otomatis, atau ongkir otomatis.
- Harga, foto (masih stok Unsplash), kontak, area layanan, dan testimoni
  masih contoh — ganti dengan data resmi sebelum promosi.

## Sebelum produksi

Ikuti checklist di `PANDUAN-HOSTING.md`. Ringkasnya: harga final, foto milik
sendiri, kontak & area layanan, hapus label "DEMO", dan jangan memasang QRIS
palsu.

## Status QRIS

- QRIS yang terpasang sekarang **statis** (`images/qris.png`): nominal diketik
  manual oleh pembeli, tidak ada verifikasi otomatis.
- Di checkout sudah ada **contoh tampilan QRIS dinamis**: nominal terkunci
  mengikuti total keranjang dan QR dibuat di browser. Kode itu **simulasi**
  (`NADILA-SWEETCAKE|SIMULASI|TOTAL=...`) dan tidak bisa dipakai membayar.
- Nominal yang benar-benar terkunci dan terverifikasi hanya bisa lewat
  penyedia pembayaran (Midtrans, Xendit, Duitku, dsb.) yang membuat QR dinamis
  di server dan mengirim webhook status pembayaran. Itu butuh backend.
- Jangan mengubah payload QRIS statis secara manual untuk "menyisipkan"
  nominal: melanggar aturan merchant/PJSP dan tetap tidak terverifikasi.
