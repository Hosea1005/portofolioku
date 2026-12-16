# Template portofolio

Satu folder per template, nama folder = `slug` di tabel `templates`.

- `meta.ts`: nama, profesi, bagian yang didukung, palet, pasangan huruf, tema bawaan. Tanpa komponen,
  supaya landing dan toko bisa memakainya tanpa memuat font template (`catalog.ts`).
- `index.tsx`: komponen `({ content, theme, entitlements, assetUrl, cvUrl, badgeHref })`.
  Tidak boleh memanggil database atau API, dan tidak tahu soal harga atau lisensi selain lewat `entitlements`.
  Semua isi dirender sebagai teks biasa, tidak pernah sebagai HTML.

Daftarkan template baru di `catalog.ts` (meta) dan `index.ts` (komponen).
Pratinjau dengan isi contoh: `/contoh/<slug>/uiux` atau `/contoh/<slug>/grafis`.
Lihat CLAUDE.md dan PRD bagian "Cara template membaca data".
