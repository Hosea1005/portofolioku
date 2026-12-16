import type { PortfolioContent, Project } from "@/lib/portfolio/schema";
import type { Entitlements } from "./types";

/** Proyek yang tampil: tidak disembunyikan, dipotong sesuai batas (EDT-05: template gratis 6). */
export function shownProjects(content: PortfolioContent, entitlements: Entitlements): Project[] {
  const visible = content.projects.filter((p) => !p.hidden);
  return entitlements.projectLimit === null ? visible : visible.slice(0, entitlements.projectLimit);
}

const MONTHS = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];

export function formatMonth(value: string): string {
  if (!value) return "";
  const [y, m] = value.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
}

export function period(start: string, end: string, current: boolean, nowLabel = "sekarang"): string {
  const a = formatMonth(start);
  const b = current ? nowLabel : formatMonth(end);
  return [a, b].filter(Boolean).join(" – ");
}

export function whatsappHref(number: string): string {
  const digits = number.replace(/\D/g, "").replace(/^0/, "62");
  return `https://wa.me/${digits}`;
}

/** Inisial untuk slot gambar kosong. */
export function initials(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export function PreviewWatermark() {
  return (
    <div
      aria-hidden
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "12vw",
        fontWeight: 700,
        color: "rgba(0,0,0,0.06)",
        transform: "rotate(-18deg)",
        zIndex: 50,
      }}
    >
      Pratinjau
    </div>
  );
}
