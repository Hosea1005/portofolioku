# Portofolioku

Platform pembuat portofolio online untuk mahasiswa tingkat akhir dan fresh graduate di Indonesia.

## Menjalankan lokal

Butuh Node.js 24.

```
npm install
cp .env.example .env.local   # isi kunci Supabase dan Midtrans sandbox
npm run dev
```

Buka http://localhost:3000.

## Perintah lain

- `npm test`: tes Vitest (aturan bisnis BR-xx dan pemeriksa frasa terlarang)
- `npm run typecheck`, `npm run lint`, `npm run build`
- `npm run db:generate`, `npm run db:migrate`: migrasi Drizzle

Menyiapkan Supabase (login, migrasi, akun owner): [docs/setup-supabase.md](docs/setup-supabase.md).

Aturan pengembangan, desain, dan copy ada di [CLAUDE.md](CLAUDE.md).
