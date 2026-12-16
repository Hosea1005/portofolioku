/** URL publik aplikasi, dipakai untuk link di email dan redirect Google. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Domain induk subdomain portofolio, mis. portofolioku.id. */
export function rootDomain(): string {
  return process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "portofolioku.id";
}

/**
 * Alamat publik portofolio. Di produksi `nama.portofolioku.id`. Saat pengembangan lokal
 * (situs di localhost) dipakai jalur `/p/nama` karena subdomain wildcard tidak tersedia.
 */
export function publicUrlFor(subdomain: string): string {
  const site = siteUrl();
  if (/\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(site)) return `${site}/p/${subdomain}`;
  return `https://${subdomain}.${rootDomain()}`;
}

export function displayUrlFor(subdomain: string): string {
  return `${subdomain}.${rootDomain()}`;
}
