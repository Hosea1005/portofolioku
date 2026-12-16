import { describe, expect, it } from "vitest";
import { adminGate, isAdminPath } from "./admin-gate";

describe("Gerbang panel admin", () => {
  it("tamu dan pengguna biasa mendapat 404 di halaman dan API admin", () => {
    expect(adminGate({ path: "/admin", role: null, twoFactorEnabled: false })).toBe("not_found");
    expect(adminGate({ path: "/admin", role: "user", twoFactorEnabled: true })).toBe("not_found");
    expect(adminGate({ path: "/api/admin/me", role: "user", twoFactorEnabled: true })).toBe("not_found");
    expect(adminGate({ path: "/admin/2fa", role: "user", twoFactorEnabled: false })).toBe("not_found");
  });

  it("staf tanpa 2FA diarahkan ke /admin/2fa", () => {
    expect(adminGate({ path: "/admin", role: "admin", twoFactorEnabled: false })).toBe("redirect_mfa");
    expect(adminGate({ path: "/admin/2fa", role: "admin", twoFactorEnabled: false })).toBe("allow");
  });

  it("API admin tanpa 2FA mendapat 404", () => {
    expect(adminGate({ path: "/api/admin/me", role: "owner", twoFactorEnabled: false })).toBe("not_found");
  });

  it("staf dengan 2FA boleh masuk", () => {
    expect(adminGate({ path: "/admin", role: "support", twoFactorEnabled: true })).toBe("allow");
    expect(adminGate({ path: "/api/admin/me", role: "owner", twoFactorEnabled: true })).toBe("allow");
  });

  it("mengenali path admin dengan tepat", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/2fa")).toBe(true);
    expect(isAdminPath("/api/admin/me")).toBe(true);
    expect(isAdminPath("/administrasi")).toBe(false);
    expect(isAdminPath("/app")).toBe(false);
  });
});
