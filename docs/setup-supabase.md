# Menyiapkan Supabase

Langkah sekali jalan supaya login, verifikasi email, dan panel admin berfungsi.

## 1. Proyek dan kunci

1. Buat proyek di supabase.com. Pilih region **Southeast Asia (Singapore)** (PRD: data disimpan di Asia Tenggara).
2. Salin `.env.example` ke `.env.local`, lalu isi:
   - `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dari Project Settings > API Keys.
   - `DATABASE_URL` dari tombol **Connect** > Transaction pooler (port 6543).
3. Jalankan migrasi: `npm run db:migrate`.

Semua tabel memakai RLS tanpa policy, jadi tidak bisa dibaca lewat kunci publishable. Aplikasi membaca database lewat `DATABASE_URL` di server.

## 2. Auth

Di Authentication > Sign In / Providers:
- **Email**: aktif, "Confirm email" aktif.
- **Google**: aktif. Buat OAuth client di Google Cloud Console, isi Client ID dan Secret. Redirect URI yang didaftarkan di Google adalah callback Supabase yang tertera di halaman itu.

Di Authentication > URL Configuration:
- Site URL: `http://localhost:3000` (lokal) atau domain produksi.
- Redirect URLs: tambahkan `http://localhost:3000/auth/callback` dan versi produksinya.

Di Authentication > Email Templates, ubah link di dua template ini:
- **Confirm signup**: `{{ .SiteURL }}/auth/konfirmasi?token_hash={{ .TokenHash }}&type=email`
- **Reset password**: `{{ .SiteURL }}/auth/konfirmasi?token_hash={{ .TokenHash }}&type=recovery`

Tulis isi email dalam Bahasa Indonesia sesuai aturan copy di CLAUDE.md.

Batas waktu link (AKN-01: verifikasi 24 jam, AKN-03: reset 1 jam): Supabase memakai satu pengaturan "Email OTP Expiration" untuk keduanya. Lihat catatan di bawah.

## 3. MFA untuk admin

Di Authentication > Multi-Factor, aktifkan **TOTP**. Panel `/admin` meminta pendaftaran aplikasi autentikator saat pertama dibuka.

## 4. Menjadikan akunmu owner

Daftar lewat `/daftar`, verifikasi email, lalu jalankan di SQL Editor:

```sql
update public.users set role = 'owner' where email = 'emailmu@contoh.com';
```

Setelah itu buka `/admin`, daftarkan autentikator, dan masukkan kodenya.

## Catatan yang perlu diputuskan

- **Batas waktu link.** Supabase tidak bisa membedakan 24 jam untuk verifikasi dan 1 jam untuk reset. Usulan: set ke 3600 detik (1 jam) demi keamanan reset, lalu halaman "Cek emailmu" menyediakan tombol kirim ulang. Ini menyimpang dari AKN-01.
- **Lanjut sebelum verifikasi (Alur 1 langkah 2).** Dengan "Confirm email" aktif, Supabase tidak membuat sesi sampai email diverifikasi, jadi pengguna email harus membuka link dulu. Pengguna Google tidak terdampak. Kalau alur ini wajib, verifikasi perlu dibuat sendiri (mis. lewat Resend) di tahap berikutnya.
- **Rate limit login 5 kali per menit per IP.** Diatur di Authentication > Rate Limits Supabase, bukan di kode.
