/** URL publik aplikasi, dipakai untuk link di email dan redirect Google. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
