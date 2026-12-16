import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Koneksi Postgres hanya di server. Pakai connection pooler Supabase (port 6543) di Vercel.
// Dibuat saat pertama dipakai, supaya halaman yang tidak butuh database tetap jalan tanpa DATABASE_URL.
let instance: PostgresJsDatabase<typeof schema> | undefined;

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (instance) return instance;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi. Salin .env.example ke .env.local.");
  instance = drizzle(postgres(url, { prepare: false }), { schema });
  return instance;
}
