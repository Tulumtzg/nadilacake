# Panduan hosting gratis + update produk tanpa buka kode

Tujuan: website tampil di internet secara gratis, dan kamu bisa mengubah **harga, produk, foto** dari HP lewat form, tanpa menyentuh `app.js`.

Susunan yang dipakai:

| Bagian | Layanan | Biaya |
| --- | --- | --- |
| Penyimpanan file & riwayat perubahan | GitHub (repo publik) | Gratis |
| Hosting website | Cloudflare Pages | Gratis |
| Panel form edit produk | Pages CMS (`app.pagescms.org`) | Gratis untuk repo publik |
| Nama domain | `nadilacake.my.id` (punyamu) | Sesuai registrar |

Alur kerjanya:

```
Kamu isi form di Pages CMS
        ↓ (otomatis commit)
products.json di GitHub berubah
        ↓ (otomatis build)
Cloudflare Pages menayangkan versi baru (± 1 menit)
```

Tidak ada server, database, atau tagihan bulanan. Tidak ada juga panel untuk melihat pesanan masuk — pesanan masih demo di browser pembeli.

---

## 1. Siapkan file yang diunggah

Yang perlu masuk ke repo (semua di folder ini):

```
index.html
style.css
app.js
products.json
images/            (foto produk; boleh kosong dulu)
.pages.yml         (pengaturan panel CMS)
_headers           (opsional, pengaturan cache Cloudflare)
```

`README.md`, `TUGAS-OPENCODE.md`, `PANDUAN-*.md` boleh ikut, tidak mengganggu.

---

## 2. Buat repo GitHub

1. Buat akun di `github.com` (kalau belum punya).
2. Tombol **+** → **New repository**.
3. Nama: `nadilacake`. Pilih **Public** (wajib untuk Pages CMS gratis).
4. **Create repository**.

### Cara A — unggah dari browser HP (paling mudah sekali jalan)

1. Di halaman repo kosong, klik **uploading an existing file**.
2. Pilih semua file: `index.html`, `style.css`, `app.js`, `products.json`, `.pages.yml`, `_headers`.
3. Commit changes.

Folder `images/` dibuat otomatis saat kamu mengunggah foto pertama lewat CMS. Kalau mau manual: **Add file → Create new file**, ketik `images/README.txt`, isi apa saja, commit.

> Catatan: sebagian browser HP menyembunyikan file berawalan titik (`.pages.yml`). Kalau tidak muncul saat memilih file, buat manual: **Add file → Create new file**, nama `.pages.yml`, lalu tempel isinya.

### Cara B — lewat Termux (kalau Hermes yang membantu)

```sh
cd ~/storage/shared/Documents/NadilaCake
git init
git add .
git commit -m "Nadila Sweetcake: versi awal"
git branch -M main
git remote add origin https://github.com/USERNAME/nadilacake.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub-mu. Saat diminta password, pakai **Personal Access Token** (GitHub → Settings → Developer settings → Tokens), bukan password akun.

---

## 3. Pasang Cloudflare Pages

1. Daftar/masuk di `dash.cloudflare.com`.
2. Menu **Workers & Pages** → **Create** → tab **Pages** → **Connect to Git**.
3. Pilih repo `nadilacake`, klik **Begin setup**.
4. Isi:
   - **Project name**: `nadilacake`
   - **Production branch**: `main`
   - **Framework preset**: `None`
   - **Build command**: kosongkan
   - **Build output directory**: `/`
5. **Save and Deploy**. Tunggu ± 1 menit.
6. Situs sudah online di `https://nadilacake.pages.dev`.

Setiap kali file di repo berubah, Cloudflare otomatis men-deploy ulang.

### Domain sendiri (`nadilacake.my.id`)

1. Di project Pages → **Custom domains** → **Set up a custom domain** → isi `nadilacake.my.id` (dan `www.nadilacake.my.id`).
2. Kalau domain belum dipindah ke Cloudflare: tambahkan **CNAME** di pengaturan DNS registrar, arahkan ke `nadilacake.pages.dev`.
3. Kalau domain sudah pakai nameserver Cloudflare: Cloudflare menambahkan record-nya otomatis.
4. Tunggu propagasi DNS (5 menit–24 jam). HTTPS dibuat otomatis.

> GitHub Pages juga bisa jadi alternatif: **Settings → Pages → Deploy from a branch → main / (root)**. Hasilnya `https://USERNAME.github.io/nadilacake/`. Bedanya, alamatnya berisi subfolder dan tidak ada pengaturan cache/redirect. Cloudflare lebih rapi untuk domain sendiri.

---

## 4. Pasang panel edit produk (Pages CMS)

1. Buka `app.pagescms.org`.
2. **Sign in with GitHub**.
3. Izinkan akses ke repo `nadilacake` (bisa hanya repo itu).
4. Pilih repo tersebut. Panel akan membaca `.pages.yml`.
5. Muncul menu **Produk & Harga**. Buka, lalu:
   - ubah **Harga** (angka saja, misal `325000`),
   - ubah **Nama/Deskripsi/Label**,
   - pilih **Kategori**,
   - unggah **Foto produk** (otomatis masuk folder `images/`),
   - **Tambah produk** untuk baris baru.
6. Klik **Save**. Perubahan di-commit ke GitHub, Cloudflare deploy ulang, dan tampil dalam ± 1 menit.

### Aturan pengisian yang penting

- **Harga**: angka rupiah tanpa `Rp`, titik, atau koma. `285000`, bukan `Rp 285.000`.
- **ID**: biarkan kosong — sistem membuatnya dari nama. Kalau suatu produk sudah pernah masuk keranjang pembeli, jangan ubah ID-nya.
- **Kategori**: pilihan saat ini `Cokelat`, `Buah`, `Mini cake`. Kategori baru perlu ditambahkan ke `.pages.yml` (bagian `options.values`).
- **Tag** `Favorit`: membuat produk ikut tampil di filter "Favorit".
- **Foto**: gunakan foto milik sendiri. Foto stok Unsplash yang sekarang hanya contoh dan sebaiknya diganti sebelum situs dipromosikan.
- Foto besar memperlambat situs. Usahakan lebar ± 1200 px dan ukuran < 300 KB per foto.

---

## 5. Rutinitas update

| Ingin mengubah | Caranya |
| --- | --- |
| Harga / nama / deskripsi | Pages CMS → Produk & Harga → ubah → Save |
| Tambah produk | Pages CMS → Produk & Harga → **Add item** → isi → Save |
| Ganti foto | Pages CMS → Produk & Harga → Foto → unggah → Save |
| Hapus produk | Pages CMS → Produk & Harga → ikon hapus di baris produk |
| Mengubah teks halaman (hero, cerita) | Belum ada di CMS — masih di `index.html`. Bisa ditambahkan nanti. |
| Kembali ke versi lama | GitHub → **Commits** → pilih commit lama → lihat file. Atau revert commit. |

---

## 6. Yang belum aktif (jangan diklaim sudah jalan)

- **Pesanan tidak masuk ke kamu.** Form checkout hanya menyimpan ke `localStorage` browser pembeli.
- **QRIS belum aktif.** Tidak ada QR merchant, tidak ada verifikasi pembayaran. Jangan memasang QRIS pribadi sebagai QR toko tanpa pengaturan resmi.
- **Ulasan belum publik.** Ulasan hanya tersimpan di browser pengulas.
- **Kontak belum resmi.** Alamat `halo@nadilacake.my.id` dan nomor WhatsApp masih placeholder.

Untuk mengaktifkan pesanan/QRIS sungguhan dibutuhkan backend + penyimpanan + verifikasi pembayaran (misalnya Supabase/Firebase + payment gateway). Itu tahap berikutnya, dan sebaiknya setelah data bisnis final.

---

## 7. Batas gratis (perkiraan, cek ulang di situs resmi)

- Cloudflare Pages: bandwidth tidak dibatasi, ± 500 build/bulan, 20.000 file per situs.
- GitHub: repo publik gratis; batas lunak ukuran repo 1 GB (foto sebaiknya dikompres).
- Pages CMS: gratis untuk repo publik; repo privat butuh paket berbayar.

---

## 8. Checklist sebelum dipromosikan

- [ ] Semua harga sudah harga resmi.
- [ ] Semua foto milik sendiri / berizin.
- [ ] Nama, deskripsi, dan klaim produk sudah disetujui pemilik.
- [ ] Nomor WhatsApp dan area layanan sudah diisi.
- [ ] Teks "DEMO WEBSITE" di bagian atas dihapus setelah data asli masuk.
- [ ] Kebijakan antar/pickup dan ongkir dijelaskan.
- [ ] QRIS: kosongkan atau tandai "belum tersedia" sampai merchant resmi siap.
