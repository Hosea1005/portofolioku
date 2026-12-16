import "server-only";

/** AKN-02: login Google aktif hanya kalau client id dan secret OAuth diisi di server. */
export function googleEnabled(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
