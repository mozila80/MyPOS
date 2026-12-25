# MyPOS

Sistem Point of Sale dengan Next.js 16, MySQL, Tailwind CSS.

## Fitur

- **Kasir** (`/`): cari & filter produk, keranjang (tersimpan walau pindah halaman), pembayaran Tunai/QRIS/Kartu Debit, hitung pajak dan kembalian, struk, dan ringkasan hari ini. Tombol **Buka Display** membuka layar pelanggan untuk kasir yang sedang login.
- **Produk** (`/products`): tambah, edit, hapus produk; atur harga, stok, dan kategori (pilih dari daftar kategori). Input harga memakai awalan `Rp` dan pemisah ribuan, stok memakai pemisah ribuan, dan tanggal kedaluwarsa dipilih lewat datepicker.
- **Kategori** (`/categories`): tambah, ubah nama, dan hapus kategori barang. Ganti nama kategori ikut memperbarui kategori semua produknya. Kategori yang masih dipakai produk atau kategori `Umum` tidak bisa dihapus.
- **Laporan** (`/reports`): ringkasan periode (jumlah transaksi, item terjual, omzet, pajak, laba), grafik penjualan per hari, tabel penjualan per hari, dan produk terlaris. Laba dihitung dari subtotal penjualan dikurangi modal (qty × harga beli). Pilih rentang tanggal lewat datepicker lalu klik **Tampilkan**, atau pakai tombol cepat **Hari Ini** / **7 Hari Terakhir** / **Bulan ini**. Isi satu tanggal saja untuk menampilkan hari itu. Tombol **Laporan Tahunan** membuka modal laporan tahunan: ringkasan, tabel per bulan (transaksi, item terjual, omzet, pajak, laba), dan produk terlaris, dengan pilihan tahun bila ada data tahun lain. Tombol **Cetak PDF** membuka halaman `/reports/annual` dan memunculkan dialog cetak browser untuk menyimpan sebagai PDF.
- **Transaksi** (`/transactions`): riwayat penjualan dan detail struk. Filter: cari resi, kasir, metode pembayaran, dan periode (datepicker, tombol **Tampilkan**, serta preset **Hari Ini** / **7 Hari Terakhir** / **Bulan ini**). Tombol **Reset** menghapus semua filter.
- **Pengaturan** (`/settings`): empat tab, yaitu Identitas Toko, Pajak, Metode Pembayaran, dan Resi. Tab Identitas Toko untuk ganti nama toko, alamat, nomor telepon, deskripsi, favicon, dan ikon/logo. Tab Pajak untuk atur pajak (%) yang ditambahkan ke subtotal saat pembayaran dan nomor NPWP. Tab Metode Pembayaran untuk kelola metode pembayaran (nama, status aktif, dan biaya tetap/persen), termasuk tambah dan hapus metode dengan konfirmasi. Tab Resi untuk atur tampilan resi: pilih yang tampil di resi (nama toko, deskripsi, alamat, nomor telepon, ikon/logo), teks header, dan teks footer, lengkap dengan pratinjau. Data disimpan di tabel `settings`. Gambar maksimal 3 MB (PNG, JPG, WebP, ICO, atau SVG). Pajak yang dipakai dijaga di server saat checkout; nilai pajak dan nominalnya disimpan di tiap transaksi.
- **Pengguna** (`/users`, khusus Administrator): kelola akun dengan level **Administrator** dan **Kasir**. Administrator bisa membuka semua menu. Kasir hanya bisa membuka Kasir dan Transaksi. User contoh `admin`/`admin123` dan `kasir`/`kasir123` dibuat dari `db/schema.sql`. Ganti password atau hapus akun contoh setelah login. Nama kasir yang login ikut tersimpan di transaksi dan tampil di resi.
- **Login**: semua halaman dan aksi dilindungi login (akun dari tabel `users`). Tombol **Keluar** ada di kanan atas.
- **Tema**: terang, gelap, atau ikut sistem (tombol di kanan atas).
- **Display pelanggan** (`/display?cashier=<username>`): setiap kasir punya layar sendiri. Status disimpan per kasir di tabel `display_state` (`cashier_id`). Buka lewat tombol **Buka Display** di halaman Kasir, lalu tampilkan di layar/monitor kedua.
- Stok berkurang otomatis dan dicek di dalam transaksi database, jadi dua kasir tidak bisa menjual stok yang sama.

## Menjalankan

1. Siapkan server MySQL (lokal, XAMPP/Laragon, Docker, atau hosting).
2. Salin `.env.example` menjadi `.env.local`, lalu isi kredensial MySQL:

   ```env
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=password
   DB_NAME=mypos
   SESSION_SECRET=secret
   ```

   `SESSION_SECRET` bisa dibuat dengan `openssl rand -base64 32`. Sesi login berlaku 7 hari.

3. Buat database `mypos` (misalnya `CREATE DATABASE mypos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`), lalu impor `db/schema.sql` ke database itu. Bisa lewat phpMyAdmin/Adminer (tab Import), MySQL Workbench, atau:

   ```bash
   npm install
   mysql -u root -p mypos < db/schema.sql
   ```

   `db/schema.sql` membuat semua tabel lengkap (`products` dengan harga beli dan tanggal kedaluwarsa, `sales`, `sale_items`, `categories`, `settings`, `users`, `display_state`, `payment_methods`), mengisi pengaturan toko, 48 produk contoh (sebagian sudah kedaluwarsa untuk uji peringatan kasir), kategori, dan user contoh `admin`/`admin123` serta `kasir`/`kasir123`. Aman diimpor ulang: tabel dan data contoh dilewati bila sudah ada. File ini untuk database baru; database dari versi lama perlu disesuaikan kolomnya secara manual.

4. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

   Buka http://localhost:3000.

## Skrip

| Perintah        | Fungsi                       |
| --------------- | ---------------------------- |
| `npm run dev`   | Jalankan server pengembangan |
| `npm run build` | Build produksi               |
| `npm run start` | Jalankan hasil build         |
| `npm run lint`  | Periksa kode dengan ESLint   |

## Struktur singkat

```
db/
  schema.sql              skema tabel, data awal, dan user contoh MySQL
public/
  ads/                    gambar slider iklan (ads.png, ads1.png, ads2.png)
  assets/                 favicon, logo, dan aset statis lain
src/
  proxy.ts                arahkan ke /login bila belum masuk
  app/                    route Next.js saja
    layout.tsx            metadata dari database + kerangka halaman
    page.tsx              halaman kasir
    login/                halaman login
    products/             halaman produk
    categories/           halaman kategori
    transactions/         riwayat transaksi (detail lewat modal)
    display/              layar pelanggan per kasir
    reports/              laporan penjualan (periode, grafik, ringkasan)
    reports/annual/       halaman cetak laporan tahunan (PDF)
    settings/             halaman pengaturan website
    users/                halaman pengguna (khusus admin)
    api/login|logout/     proses login dan logout
    api/branding/[kind]/  penyaji gambar favicon/ikon
  actions/                server action per fitur
    sales.ts              checkout penjualan
    products.ts           CRUD produk (harga beli, harga jual, kedaluwarsa)
    categories.ts         CRUD kategori
    settings.ts           simpan pengaturan website
    users.ts              CRUD pengguna
  components/             komponen UI per fitur
    layout/               navbar, tema terang/gelap
    pos/                  layar kasir
    display/              tampilan pelanggan
    products/             tabel dan form produk
    categories/           tabel dan form kategori
    transactions/         tabel transaksi dan filter
    reports/              form periode, isi laporan tahunan, tombol cetak
    settings/             form pengaturan
    users/                tabel dan form pengguna
    receipt/              tampilan struk
    ui/                   komponen bersama (modal, dialog, datepicker, pagination)
  lib/                    logika bersama
    db.ts                 koneksi pool MySQL (mysql2)
    queries.ts            query baca untuk halaman
    types.ts              tipe data bersama
    format.ts             format rupiah, tanggal, dan nama bulan
    fees.ts               label metode pembayaran dan hitung biaya layanan
    password.ts           hash dan cek password (scrypt)
    session.ts            token sesi HMAC dan cek kredensial
    auth.ts               baca sesi dari cookie (server)
    action-helpers.ts     cek sesi dan revalidasi untuk aksi
    branding.ts           URL gambar favicon/ikon
    receipt.ts            urutan bagian resi
    sound.ts              bunyi notifikasi kasir
    users.ts              data user dan label peran
```

## Kode Error

- **ED01**: Koneksi Database Terputus. Pastikan konfigurasi Database sudah benar, dan terhubung dengan Database.

## Catatan

- Akun user disimpan di tabel `users` dengan password ter-hash (scrypt). Kelola user lewat menu **Pengguna** sebagai Administrator.
- Ganti password user contoh `admin`/`admin123` dan `kasir`/`kasir123`, dan isi `SESSION_SECRET`, sebelum dipakai di jaringan publik.
- Jika tabel `users` masih kosong, halaman login menampilkan peringatan untuk mengimpor `db/schema.sql`.
- Sesi disimpan di cookie `pos_session` (HttpOnly, SameSite=Lax, Secure saat produksi). Sesi berlaku 7 hari; user yang levelnya diubah perlu login ulang.
