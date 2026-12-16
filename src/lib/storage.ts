import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

/**
 * Penyimpanan file lokal (foto, CV). File disimpan di disk server, di luar folder
 * `public`, demi kerahasiaan data. File hanya keluar lewat Route Handler yang
 * memeriksa izin. Jangan pernah menyajikan STORAGE_DIR sebagai folder statis.
 */
function root(): string {
  // turbopackIgnore: folder data runtime, bukan kode; jangan ikut di-trace ke output build.
  return resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? "storage");
}

const KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_.-]*)*$/;

/** Kunci file seperti `users/<id>/images/<uuid>-800.webp`. Menolak `..`, path absolut, dan karakter aneh. */
export function isSafeKey(key: string): boolean {
  return KEY_PATTERN.test(key) && !key.split("/").some((part) => part === ".." || part.startsWith(".."));
}

export function pathForKey(key: string): string {
  if (!isSafeKey(key)) throw new Error(`Kunci file tidak valid: ${key}`);
  const base = root();
  const full = resolve(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ base, key));
  if (!full.startsWith(base + sep)) throw new Error(`Kunci file keluar dari folder penyimpanan: ${key}`);
  return full;
}

export async function putFile(key: string, data: Uint8Array): Promise<void> {
  const full = pathForKey(key);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function getFile(key: string): Promise<Buffer | null> {
  try {
    return await readFile(pathForKey(key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function deleteFile(key: string): Promise<void> {
  await rm(pathForKey(key), { force: true });
}
