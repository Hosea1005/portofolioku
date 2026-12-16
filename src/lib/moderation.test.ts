import { describe, expect, it } from "vitest";
import { suspiciousTerms } from "./moderation";

describe("moderasi", () => {
  it("ADM-07 portofolio dengan kata kunci phishing masuk antrean tinjauan", () => {
    const content = { profile: { name: "Promo", bio: "Verifikasi akun BCA kamu di sini, masukkan kode OTP." }, projects: [{ title: "Login" }] };
    expect(suspiciousTerms(content)).toEqual(expect.arrayContaining(["login", "verifikasi akun", "otp", "bca"]));
  });

  it("ADM-07 kata biasa tidak memicu tinjauan", () => {
    const content = { profile: { name: "Nadia Putri", bio: "Merancang aplikasi untuk UMKM di Bandung." }, projects: [{ title: "Redesain aplikasi kasir", role: "UI/UX" }] };
    expect(suspiciousTerms(content)).toEqual([]);
    // "bri" tidak cocok di dalam kata lain seperti "fabrikasi".
    expect(suspiciousTerms({ bio: "Fabrikasi dan brief desain" })).toEqual([]);
  });
});
