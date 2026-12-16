# CLAUDE.md: aturan proyek Portofolioku

Portofolioku adalah aplikasi web untuk membuat portofolio online lewat form, untuk mahasiswa tingkat akhir dan fresh graduate di Indonesia. Pengguna mengisi data sekali, memilih template, lalu mendapat link `nama.portofolioku.id`. Template berbayar dibeli satuan dengan masa aktif 1 bulan, diperpanjang manual, dengan masa tenggang 7 hari lalu fallback ke template gratis.

Sumber kebenaran:
- PRD: https://claude.ai/artifact/3SuTjMPGNXPAqMmwKk2v6c
- Arah desain UI/UX: https://claude.ai/artifact/XKnEdjmVRhYfYsE2CLdaek
- Figma: file `r0YcqOi1vpjJF4SreOU5SY`

Kalau PRD ambigu, anggap itu bug di dokumen. Tanyakan ke pemilik proyek atau catat di "Pertanyaan terbuka", jangan ditebak.

@AGENTS.md

## Stack

| Bagian | Pilihan |
|---|---|
| Framework | Next.js 16 (App Router) + TypeScript + React 19 |
| Styling | Tailwind CSS v4, token di `src/app/globals.css` |
| Database | PostgreSQL milik sendiri (lokal / server sendiri), lewat Drizzle ORM (`src/db`) |
| Auth | Better Auth (`src/lib/auth/auth.ts`): email + password (Argon2id), Google, verifikasi, reset, TOTP |
| File | Disk lokal di `STORAGE_DIR`, di luar `public` (`src/lib/storage.ts`) |
| Validasi | Zod, satu skema dipakai klien dan server |
| Pembayaran | Midtrans Snap (QRIS, GoPay, ShopeePay, VA). Sandbox dulu |
| Email | Resend (kosong = dicetak ke konsol saat dev) |
| Tes | Vitest |
| Hosting | Server dengan disk tetap (VPS), wildcard `*.portofolioku.id`. Bukan serverless, karena file disimpan lokal |

Next.js 16 berbeda dari data latihanmu (mis. `middleware` sekarang `proxy`, `cacheComponents` aktif). Baca dokumen di `node_modules/next/dist/docs/` sebelum memakai API Next.js yang belum pernah dipakai di repo ini.

## Perintah

```
npm run dev          # server lokal
npm test             # semua tes Vitest
npm run typecheck    # next typegen + tsc
npm run lint
npm run build
npm run db:generate  # buat migrasi dari src/db/schema.ts
npm run db:migrate
```

Sebelum menyatakan sebuah tugas selesai: `npm test`, `npm run typecheck`, dan `npm run lint` harus lolos.

## Struktur

```
src/proxy.ts          /app untuk yang login, 404 asli untuk /admin non-staf
src/app/(auth)/       daftar, masuk (+ /masuk/2fa), lupa-password, atur-password
src/app/api/auth/     endpoint Better Auth
src/app/app/          area pengguna yang login
src/app/admin/        panel admin (+ /admin/2fa)
src/app/api/admin/    API admin, setiap handler memanggil authorizeAdminApi()
src/db/               skema dan koneksi Drizzle (server saja), getDb()
drizzle/              migrasi SQL hasil db:generate, di-commit
src/lib/auth/         konfigurasi Better Auth, DAL sesi, peran, gerbang admin, validasi form
src/lib/storage.ts    simpan/baca file lokal dengan kunci yang divalidasi
src/lib/licensing.ts  SEMUA logika tanggal lisensi (BR-09 s.d. BR-23)
src/lib/copy/         daftar frasa terlarang + pendeteksinya
src/lib/i18n.ts       akses teks antarmuka
src/messages/id.json  semua teks antarmuka
src/templates/<slug>/ satu folder per template portofolio
```

## Lingkup

- Bangun per tahap sesuai "Urutan pembangunan" di PRD: Fondasi, Isi portofolio, Template dan publikasi, Lisensi tanpa pembayaran, Pembayaran, Pengingat dan analitik, Template berbayar dan AI, Pengerasan. Jangan pindah tahap sebelum kriteria penerimaan tahap itu lolos.
- Jangan menambah fitur, halaman, atau library (terutama library UI seperti shadcn, MUI, Chakra) yang tidak disebut PRD. Kalau merasa perlu, tanya dulu.
- Tidak dibangun sama sekali: blog, toko online, editor drag-and-drop, aplikasi mobile native, kolaborasi tim.

## Aturan kode yang tidak boleh dilanggar

1. **Harga, jenis order, dan status lisensi selalu dihitung di server.** Endpoint tidak pernah menerima harga atau jenis order dari klien; field seperti itu diabaikan.
2. **Logika tanggal lisensi hanya di `src/lib/licensing.ts`**, sebagai fungsi murni yang menerima `now` sebagai parameter. Zona waktu Asia/Jakarta, database UTC.
3. **Setiap aturan BR-xx punya minimal satu tes unit** yang namanya memuat kodenya, mis. `BR-12 perpanjangan di masa tenggang menambah dari expires_at lama`. Kode kebutuhan (AKN-01, EDT-05, TKO-03, dst.) juga dipakai di nama tes dan pesan commit.
4. **Uang = integer Rupiah**, tidak pernah float. Waktu = `timestamptz` UTC.
5. **Webhook Midtrans adalah satu-satunya sumber status bayar.** Verifikasi signature SHA512 secara constant-time, cek ulang ke Get Status API, proses dalam transaksi database dengan row lock pada order, idempoten, status tidak boleh mundur dari `paid` (kecuali ke `refunded`). Redirect di browser tidak boleh mengubah status.
6. **Server Key Midtrans, `BETTER_AUTH_SECRET`, dan `DATABASE_URL` hanya di server.** File yang memakainya diawali `import "server-only"`. Hanya variabel `NEXT_PUBLIC_*` yang boleh sampai ke browser.
7. **Isi portofolio terpisah dari template.** Isi adalah satu dokumen JSONB (divalidasi Zod, punya `schema_version`). Template menerima `render({ content, theme, entitlements })` dan tidak boleh memanggil database atau API, atau tahu soal harga/lisensi selain lewat `entitlements`.
8. **Halaman publik tidak pernah error karena status pembayaran** (BR-19). Kalau template terpasang tidak boleh dipakai, render template gratis default.
9. **Akun non-admin yang membuka `/admin` atau API admin mendapat 404**, bukan 403. Periksa peran di setiap endpoint admin, bukan hanya di UI.
10. **Konten pengguna disanitasi.** Tidak ada HTML atau script dari pengguna di halaman publik. EXIF gambar dibuang.
11. **Semua teks antarmuka lewat `src/messages/id.json` dan `t()`.** Jangan menulis teks langsung di JSX.

### Auth dan sesi

- Login, verifikasi (24 jam), reset password (1 jam), Google, dan TOTP dikelola Better Auth. Form di browser memanggil `authClient` (`src/lib/auth/client.ts`) supaya rate limit di `/api/auth` berlaku. Setup ada di `docs/setup-lokal.md`.
- Tabel `users`, `sessions`, `accounts`, `verifications`, `two_factors` mengikuti skema Better Auth. Nama properti JS-nya jangan diganti.
- Ambil pengguna di server lewat `getCurrentUser()` / `requireUser()` / `requireStaff()` di `src/lib/auth/dal.ts`. Peran selalu dibaca dari database, bukan dari klien.
- Pendaftar email boleh lanjut sebelum verifikasi (Alur 1). Aksi "Terbitkan" wajib memeriksa `emailVerified` di server.
- Dengan Cache Components, komponen yang membaca sesi harus di dalam `<Suspense>`, dan `notFound()` di dalamnya hanya menghasilkan soft 404 (status 200). Karena itu 404 untuk `/admin` diputuskan di `src/proxy.ts`. Halaman admin tetap memanggil `requireStaff()` sebagai lapisan kedua.
- Setiap Server Action memeriksa sesi sendiri; jangan percaya bahwa halaman yang memanggilnya sudah dilindungi.
- Tabel baru wajib `.enableRLS()`, lalu `npm run db:generate` dan commit folder `drizzle/`.
- File pengguna hanya lewat `src/lib/storage.ts` dan dikeluarkan lewat Route Handler yang memeriksa izin. Jangan menaruh file pengguna di `public`.

Area yang wajib dibaca manusia baris per baris sebelum rilis: verifikasi webhook, modul lisensi dan fallback, pemeriksaan peran admin, unggahan file, sanitasi konten pengguna. Tandai PR yang menyentuh area ini.

## Desain: "Hitam putih"

Rasa yang dituju: studio desain kecil yang percaya diri, editorial, bukan dashboard SaaS. Kesan keren datang dari kontras, huruf besar, dan ruang kosong, bukan dari warna atau efek.

**Warna.** Hanya token ini (lihat `globals.css`): `latar #FFFFFF`, `latar-2 #EFEFEF`, `tinta #0A0A0A`, `tinta-2 #1C1C1C`, `aksen #0A0A0A`, `abu #5E5E5E`, `garis #D6D6D6`, plus tiga warna status lisensi. Jangan menulis kode warna hex atau warna Tailwind bawaan (`blue-500`, `gray-400`, dst.) di komponen. Di section hitam (`.section-gelap`) teks sekunder memakai putih 64%.

**Tipografi.**
- Display dan angka bukti: Instrument Serif (`font-serif`). Hero 96/48 px, tinggi baris 0,95. Satu kata kunci boleh miring.
- Judul section dan teks: Instrument Sans (`font-sans`). Judul 40/28 px berat 500; teks 17/16 px, tinggi baris 1,55, maks. 68 karakter per baris.
- Label dan meta: JetBrains Mono 500 (`font-mono`), 12 px, **huruf kecil**: `ui/ux · rp49.000`. Bukan label kapital berjarak lebar.

**Komponen.** Radius 6 px untuk tombol dan input (`rounded-tombol`), 10 px untuk kartu (`rounded-kartu`). Tanpa bayangan; kedalaman dari garis 1 px dan pergantian latar. Hanya **satu tombol berisi** per area pandang: hitam di section putih, putih di section hitam. Aksi lain berupa tombol garis atau tautan. Input: label di atas (bukan placeholder), fokus cincin hitam 2 px, pesan error di bawah diawali "!".

**Layout.** Mulai dari lebar 360 px. Grid 12 kolom, konten boleh mulai di kolom 2 atau 3. Section gelap untuk momen emosional (hero, bukti, penutup), terang untuk yang fungsional (toko, harga, FAQ). Landing maksimal 7 section.

**Motion.** Untuk memberi tahu, bukan menghias. Hover 150–200 ms. Reveal judul section sekali saja: naik 16 px + `clip-path`, 600 ms, `ease-reveal`. Semua animasi mati saat `prefers-reduced-motion`. Satu-satunya momen "perayaan" adalah URL muncul per huruf setelah terbit. Tanpa konfeti.

**Target performa.** LCP ≤ 2,5 detik di HP kelas menengah 4G, halaman publik ≤ 150 KB tanpa gambar, Lighthouse mobile ≥ 90, WCAG 2.1 AA.

### Pola visual yang dilarang

Tolak kalau kamu (atau saran AI mana pun) cenderung membuat ini:
- Gradien apa pun, terutama ungu-biru/ungu-pink. Glassmorphism, blob, partikel, mesh gradient, parallax berlapis, kursor kustom.
- Ikon sparkle, bintang, atau tongkat sihir untuk fitur AI. Pakai label teks: "Bantu tulis".
- Emoji di judul, tombol, navigasi, atau email.
- Grid kartu fitur 3×2 dengan ikon bulat di atas judul dua kata.
- Radius 16 px ke atas dengan bayangan lembut.
- Ilustrasi 3D, foto stok orang di depan laptop, gambar AI.
- Testimoni dengan avatar buatan atau nama samaran. Testimoni hanya dari pengguna nyata dengan izin.
- Angka di landing yang tidak punya sumber data internal. Kalau belum ada data, jangan tulis angkanya.
- Hitung mundur palsu atau label "Promo terbatas" di checkout.

## Copy: bahasa dan nada

Suara: kakak tingkat yang sudah kerja di studio. Pakai "kamu" (bukan "lo", bukan "Anda"), Bahasa Indonesia baku tapi santai ("sudah", bukan "udah"). Kalimat pendek, satu gagasan, di bawah 15 kata. Konkret: angka, contoh, nama hal yang nyata. Istilah teknis yang lazim dipakai apa adanya (template, link, upload).

- Tidak memakai tanda pisah panjang (em dash). Pakai titik atau koma.
- Tidak memakai rangkaian tiga kata sifat ("kreatif, inovatif, dan berorientasi hasil").
- Tidak membuka berulang dengan pola "Tidak hanya …, tetapi juga …".
- Pesan error menyebut penyebab dan langkah berikutnya: "Fotonya lebih dari 5 MB. Kecilkan dulu, lalu unggah lagi." Bukan "Oops! Terjadi kesalahan."
- Tombol menyebut aksinya: "Buat portofolio gratis", "Bayar Rp49.000". Harga ditulis `Rp49.000`, tanpa desimal.

Frasa terlarang ada di `src/lib/copy/banned-phrases.ts`. Tes `banned-phrases.test.ts` memindai semua file di `src/messages/`. Setiap teks baru wajib lolos tes itu; kalau menambah file copy baru (template email, dll.), tambahkan juga ke pemindaian. Daftar yang sama dipakai prompt sistem asisten AI (AI-04): AI tidak boleh mengarang angka atau klaim yang tidak ada di input pengguna.

## Git

- Kerja di branch, bukan langsung di `main`. Commit kecil dengan pesan yang menyebut kode kebutuhan bila ada, mis. `BR-12: perpanjangan menambah dari expires_at lama`.
- Jangan commit `.env.local` atau rahasia apa pun. Variabel baru ditambahkan ke `.env.example` tanpa nilai.
- Jangan push atau membuka PR tanpa diminta pemilik proyek.
