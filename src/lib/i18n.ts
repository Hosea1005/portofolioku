import id from "@/messages/id.json";

// MVP hanya Bahasa Indonesia, tetapi semua teks antarmuka tetap lewat file ini (PRD: Bahasa / i18n).
type Messages = typeof id;

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends readonly unknown[]
      ? never
      : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

type Lists<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? never
    : T[K] extends readonly unknown[]
      ? `${P}${K}`
      : Lists<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;
/** Kunci yang isinya daftar (mis. profesi di pita berjalan, baris FAQ). */
export type MessageListKey = Lists<Messages>;

function resolve(key: string): unknown {
  return key.split(".").reduce<unknown>((node, part) => {
    return node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined;
  }, id);
}

function lookup(key: string): string | undefined {
  const value = resolve(key);
  return typeof value === "string" ? value : undefined;
}

/** Daftar teks: `["a", "b"]`. */
export function tList(key: MessageListKey): string[] {
  const value = resolve(key);
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) throw new Error(`Daftar teks tidak ditemukan: ${key}`);
  return value;
}

/** Daftar pasangan atau baris: `[["tanya", "jawab"], ...]`. */
export function tRows(key: MessageListKey): string[][] {
  const value = resolve(key);
  if (!Array.isArray(value) || !value.every((r) => Array.isArray(r))) throw new Error(`Tabel teks tidak ditemukan: ${key}`);
  return value as string[][];
}

export function isMessageKey(key: string): key is MessageKey {
  return lookup(key) !== undefined;
}

/** Ambil teks. `{nama}` di dalam teks diganti dengan nilai dari `params`. */
export function t(key: MessageKey, params?: Record<string, string>): string {
  const value = lookup(key);
  if (value === undefined) throw new Error(`Teks tidak ditemukan: ${key}`);
  if (!params) return value;
  return value.replace(/\{(\w+)\}/g, (match, name: string) => params[name] ?? match);
}
