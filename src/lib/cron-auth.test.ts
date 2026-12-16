import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { isCronAuthorized } = await import("./cron-auth");

describe("BR-16 job lisensi hanya bisa dipicu dengan rahasia", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("BR-16 rahasia benar diterima, yang salah atau kosong ditolak", () => {
    vi.stubEnv("CRON_SECRET", "a".repeat(40));
    expect(isCronAuthorized(`Bearer ${"a".repeat(40)}`)).toBe(true);
    expect(isCronAuthorized(`Bearer ${"a".repeat(39)}`)).toBe(false);
    expect(isCronAuthorized("a".repeat(40))).toBe(false);
    expect(isCronAuthorized(null)).toBe(false);
  });

  it("BR-16 tanpa CRON_SECRET yang cukup panjang semua ditolak", () => {
    vi.stubEnv("CRON_SECRET", "pendek");
    expect(isCronAuthorized("Bearer pendek")).toBe(false);
  });
});
