# Menjalankan Portofolioku di komputer sendiri

Semua data (database dan file pengguna) disimpan di server sendiri. Tidak ada layanan pihak ketiga untuk database, login, atau file.

## 1. Database PostgreSQL

Buat user dan database khusus aplikasi (jangan pakai user `postgres`). Di psql atau pgAdmin:

```sql
create user portofolioku with password 'ganti-dengan-password-kuat';
create database portofolioku owner portofolioku;
```

## 2. Environment

```
copy .env.example .env.local
```

Isi minimal:
- `DATABASE_URL=postgres://portofolioku:PASSWORD@localhost:5432/portofolioku`
- `BETTER_AUTH_SECRET`: string acak 32 byte. Buat dengan
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`

Lalu jalankan migrasi:

```
npm run db:migrate
npm run dev
```

## 3. Email saat development

Kalau `RESEND_API_KEY` kosong, email verifikasi dan atur ulang password dicetak ke terminal tempat `npm run dev` berjalan. Salin link dari sana ke browser.

## 4. Login Google (OAuth)

Ada dua cara masuk: Google, atau email + password (alamat Gmail juga bisa dipakai di sini). Tombol Google baru muncul di `/masuk` dan `/daftar` setelah dua variabel di bawah diisi.

1. Buka Google Cloud Console, buat project, lalu buka **APIs & Services > OAuth consent screen**. Pilih External, isi nama aplikasi dan email dukungan. Scope cukup `email`, `profile`, `openid`.
2. Buka **Credentials > Create credentials > OAuth client ID**, tipe **Web application**.
3. Authorized JavaScript origins: `http://localhost:3000` (dan `https://portofolioku.id` di produksi).
4. Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google` (dan `https://portofolioku.id/api/auth/callback/google`).
5. Salin Client ID dan Client secret ke `.env`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```
6. Restart `npm run dev`.

Selama consent screen masih mode Testing, hanya email yang kamu tambahkan sebagai test user yang bisa masuk. Kalau pengguna sudah daftar dengan email + password lalu masuk dengan Google memakai email yang sama, akunnya disatukan.

## 5. Menjadikan akunmu owner

Daftar lewat `/daftar`, lalu jalankan:

```sql
update users set role = 'owner' where email = 'emailmu@contoh.com';
```

Buka `/admin`. Kamu diminta memasukkan password, memindai QR dengan aplikasi autentikator, dan menyimpan kode cadangan. Setelah itu, setiap kali masuk, akun ini meminta kode 6 digit.

## 6. File pengguna

Foto dan CV disimpan di folder `STORAGE_DIR` (default `./storage`), di luar folder `public`, dan tidak pernah di-commit. Masukkan folder ini ke jadwal backup bersama database.

## Catatan produksi

Karena file disimpan di disk lokal, aplikasi harus berjalan di server dengan disk tetap (VPS atau server sendiri, `npm run build && npm start` di belakang Nginx/Caddy dengan HTTPS). Hosting serverless seperti Vercel tidak cocok, karena disknya hilang setiap deploy.

### Subdomain portofolio

Arahkan DNS wildcard `*.portofolioku.id` (dan `portofolioku.id`) ke server, dengan sertifikat wildcard di Nginx/Caddy. Proxy aplikasi memetakan `nama.portofolioku.id` ke halaman portofolio. Saat development, buka `http://localhost:3000/p/nama` atau `http://nama.localhost:3000`.

### Job lisensi tiap 15 menit (BR-16)

Isi `CRON_SECRET` dengan string acak minimal 32 karakter, lalu pasang cron di server:

```
*/15 * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://portofolioku.id/api/cron/lisensi
```

Job memperbarui status lisensi dan memasang template fallback untuk lisensi yang sudah lewat masa tenggang. Di Windows saat development, jalankan perintah `curl` yang sama ke `http://localhost:3000` secara manual.

### Pembayaran Midtrans (sandbox)

1. Buat akun di dashboard Midtrans, pilih mode Sandbox, lalu salin Server Key dan Client Key ke `MIDTRANS_SERVER_KEY` dan `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`. `MIDTRANS_IS_PRODUCTION=false`.
2. Di Settings > Payment > Notification URL, isi `https://portofolioku.id/api/webhooks/midtrans`. Saat development, Midtrans tidak bisa menjangkau `localhost`, jadi pakai tunnel (mis. ngrok) atau jalankan rekonsiliasi manual di bawah.
3. Pasang rekonsiliasi tiap jam. Order pending berumur 30 menit sampai 25 jam dicek ke Get Status API, untuk menangkap webhook yang hilang:

```
0 * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://portofolioku.id/api/cron/rekonsiliasi
```

Status bayar hanya berubah lewat webhook yang signature-nya valid dan sudah dikonfirmasi Get Status API, atau lewat rekonsiliasi. Halaman redirect setelah bayar hanya membaca status. Metode bayar default: QRIS, GoPay, ShopeePay, dan VA. VA mati otomatis untuk total di bawah Rp50.000 (setting `payments.vaMinAmount`).

Halaman toko `/template` dirender saat build dan disegarkan tiap jam, jadi `npm run build` membaca database yang ada di `DATABASE_URL`.

### Pengingat masa aktif (NTF-01)

Pasang job pengingat tiap jam. Pengingat dikirim saat jatuh tempo pukul 09.00 WIB (H-7, H-3, H-0, lalu hari ke-1, ke-4, ke-7 masa tenggang), dan tiap jenis hanya sekali per masa aktif:

```
5 * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://portofolioku.id/api/cron/pengingat
```

Link bayar di email berlaku 10 hari dan ditandatangani dengan `BETTER_AUTH_SECRET`. Email pemberitahuan fallback dikirim oleh job lisensi. Pengingat WhatsApp belum dikirim karena penyedianya masih pertanyaan terbuka di PRD.

### Analitik pengunjung (ANL)

Halaman publik mengirim beacon kecil ke `/api/a` di domain utama. Tidak ada cookie. Pengunjung unik dihitung dari hash IP + user agent + tanggal yang digarami `BETTER_AUTH_SECRET`, jadi IP mentah tidak pernah disimpan. Di belakang Nginx/Caddy, teruskan header `X-Forwarded-For`.
