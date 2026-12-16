import { describe, expect, it } from "vitest";
import { authErrorKey, linkErrorKey } from "./errors";

describe("Pesan error akun", () => {
  it("AKN-01 email terdaftar memberi pesan 'sudah terdaftar'", () => {
    expect(authErrorKey({ code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" })).toBe("auth.errors.emailTaken");
  });

  it("rate limit (429) memberi pesan tunggu 1 menit", () => {
    expect(authErrorKey({ status: 429 })).toBe("auth.errors.rateLimited");
  });

  it("kode tak dikenal tidak pernah tampil mentah", () => {
    expect(authErrorKey({ code: "SESUATU_BARU" })).toBe("auth.errors.server");
    expect(authErrorKey(null)).toBe("auth.errors.server");
  });

  it("AKN-02 Google ke akun yang belum diverifikasi diberi penjelasan", () => {
    expect(linkErrorKey("account_not_linked")).toBe("auth.errors.googleNotLinked");
    expect(linkErrorKey(null)).toBeUndefined();
  });
});

describe("Pesan error login Google", () => {
  it("AKN-02 login Google dibatalkan atau kedaluwarsa punya pesan sendiri", () => {
    expect(linkErrorKey("access_denied")).toBe("auth.errors.googleCancelled");
    expect(linkErrorKey("state_mismatch")).toBe("auth.errors.googleRetry");
    expect(linkErrorKey("email_not_found")).toBe("auth.errors.googleNoEmail");
  });
});
