import { defineConfig } from "drizzle-kit";

// Migrasi dibuat dari src/db/schema.ts. DATABASE_URL = connection string Postgres (Supabase).
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
});
