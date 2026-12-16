# Template portofolio

Satu folder per template, nama folder = `slug` di tabel `templates`.
Setiap template mengekspor `render({ content, theme, entitlements })` dan tidak boleh
memanggil database, API, atau tahu soal harga/lisensi selain lewat `entitlements`.
Lihat CLAUDE.md dan PRD bagian "Cara template membaca data".
