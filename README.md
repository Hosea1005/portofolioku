# Portofolioku

Platform pembuat portofolio online untuk mahasiswa tingkat akhir dan fresh graduate di Indonesia.

## Menjalankan lokal

Butuh Node.js 24 dan PostgreSQL.

```
npm install
cp .env.example .env.local   # isi DATABASE_URL dan BETTER_AUTH_SECRET
npm run db:migrate
npm run dev
```

Buka http://localhost:3000.

## Perintah lain

- `npm test`: tes Vitest (aturan bisnis BR-xx dan pemeriksa frasa terlarang)
- `npm run typecheck`, `npm run lint`, `npm run build`
- `npm run db:generate`, `npm run db:migrate`: migrasi Drizzle

Panduan lengkap (database, email dev, Google, akun owner): [docs/setup-lokal.md](docs/setup-lokal.md).

Aturan pengembangan, desain, dan copy ada di [CLAUDE.md](CLAUDE.md).
