/**
 * Memetakan permintaan ke portofolio publik. Fungsi murni, dipakai proxy.
 * - `nama.portofolioku.id/...` (produksi) atau `nama.localhost/...` (uji lokal) → subdomain.
 * - `/p/nama/...` di domain utama → jalur, dipakai saat pengembangan.
 */
export type PortfolioRoute =
  | { kind: "none" }
  | { kind: "subdomain"; sub: string; rest: string }
  | { kind: "path"; sub: string; rest: string };

/** Jalur yang tersedia di halaman publik. Selain ini 404. */
export const PUBLIC_PATHS = ["", "/cv", "/og"] as const;

/** Jalur yang diteruskan apa adanya dari host subdomain (aset build, gambar, API). */
const PASSTHROUGH = /^\/(_next|api)(\/|$)|^\/favicon\.ico$/;

export function portfolioRoute(host: string | null, path: string, rootDomain: string): PortfolioRoute {
  const hostname = (host ?? "").toLowerCase().replace(/:\d+$/, "");
  const sub = subdomainOf(hostname, rootDomain);
  if (sub) {
    if (PASSTHROUGH.test(path)) return { kind: "none" };
    return { kind: "subdomain", sub, rest: path === "/" ? "" : path.replace(/\/$/, "") };
  }
  const match = /^\/p\/([^/]+)(\/.*)?$/.exec(path);
  if (match) return { kind: "path", sub: match[1].toLowerCase(), rest: (match[2] ?? "").replace(/\/$/, "") };
  return { kind: "none" };
}

function subdomainOf(hostname: string, rootDomain: string): string | null {
  for (const root of [rootDomain.toLowerCase(), "localhost"]) {
    if (!hostname.endsWith(`.${root}`)) continue;
    const label = hostname.slice(0, -(root.length + 1));
    if (!label || label.includes(".") || label === "www") return null;
    return label;
  }
  return null;
}
