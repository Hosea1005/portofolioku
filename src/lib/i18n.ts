import id from "@/messages/id.json";

// MVP hanya Bahasa Indonesia, tetapi semua teks antarmuka tetap lewat file ini (PRD: Bahasa / i18n).
type Messages = typeof id;

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;

function lookup(key: string): string | undefined {
  const value = key.split(".").reduce<unknown>((node, part) => {
    return node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined;
  }, id);
  return typeof value === "string" ? value : undefined;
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
