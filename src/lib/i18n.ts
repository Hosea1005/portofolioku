import id from "@/messages/id.json";

// MVP hanya Bahasa Indonesia, tetapi semua teks antarmuka tetap lewat file ini (PRD: Bahasa / i18n).
type Messages = typeof id;

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;

export function t(key: MessageKey): string {
  const value = key.split(".").reduce<unknown>((node, part) => {
    return node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined;
  }, id);
  if (typeof value !== "string") throw new Error(`Teks tidak ditemukan: ${key}`);
  return value;
}
