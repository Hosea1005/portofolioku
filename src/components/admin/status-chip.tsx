/** Chip status yang seragam di semua tabel admin. Hanya hitam, putih, dan abu. */
export type ChipTone = "solid" | "outline" | "muted" | "soft";

const TONE: Record<ChipTone, string> = {
  solid: "bg-tinta text-latar border-tinta",
  outline: "border-tinta text-tinta",
  soft: "bg-latar-2 border-garis text-tinta",
  muted: "border-garis text-abu",
};

export function StatusChip({ tone, children }: { tone: ChipTone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[11px] leading-4 whitespace-nowrap ${TONE[tone]}`}>{children}</span>;
}

export const ORDER_TONE: Record<string, ChipTone> = {
  paid: "solid",
  needs_review: "outline",
  pending: "soft",
  refunded: "soft",
  expired: "muted",
  failed: "muted",
};

export const LICENSE_TONE: Record<string, ChipTone> = { active: "solid", grace: "outline", expired: "muted" };
