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

## 4. Login Google (opsional)

Buat OAuth client di Google Cloud Console (tipe Web application). Authorized redirect URI:
`http://localhost:3000/api/auth/callback/google` (dan versi domain produksi). Isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.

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
