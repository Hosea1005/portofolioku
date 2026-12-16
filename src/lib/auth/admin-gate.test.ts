import { describe, expect, it } from "vitest";
import { adminGate, isAdminPath } from "./admin-gate";

describe("Gerbang panel admin", () => {
  it("tamu dan pengguna biasa mendapat 404 di halaman dan API admin", () => {
    expect(adminGate({ path: "/admin", role: null, aal: null })).toBe("not_found");
    expect(adminGate({ path: "/admin", role: "user", aal: "aal2" })).toBe("not_found");
    expect(adminGate({ path: "/api/admin/me", role: "user", aal: "aal2" })).toBe("not_found");
    expect(adminGate({ path: "/admin/2fa", role: "user", aal: "aal1" })).toBe("not_found");
  });

  it("staf tanpa 2FA diarahkan ke /admin/2fa", () => {
    expect(adminGate({ path: "/admin", role: "admin", aal: "aal1" })).toBe("redirect_mfa");
    expect(adminGate({ path: "/admin/2fa", role: "admin", aal: "aal1" })).toBe("allow");
  });

  it("API admin tanpa 2FA mendapat 404", () => {
    expect(adminGate({ path: "/api/admin/me", role: "owner", aal: "aal1" })).toBe("not_found");
  });

  it("staf dengan 2FA boleh masuk", () => {
    expect(adminGate({ path: "/admin", role: "support", aal: "aal2" })).toBe("allow");
    expect(adminGate({ path: "/api/admin/me", role: "owner", aal: "aal2" })).toBe("allow");
  });

  it("mengenali path admin dengan tepat", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/2fa")).toBe(true);
    expect(isAdminPath("/api/admin/me")).toBe(true);
    expect(isAdminPath("/administrasi")).toBe(false);
    expect(isAdminPath("/app")).toBe(false);
  });
});
