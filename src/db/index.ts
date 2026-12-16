import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Koneksi Postgres hanya di server. Pakai connection pooler Supabase (port 6543) di Vercel.
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL belum diisi. Salin .env.example ke .env.local.");

const client = postgres(url, { prepare: false });
export const db = drizzle(client, { schema });
