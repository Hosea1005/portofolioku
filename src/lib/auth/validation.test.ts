import { describe, expect, it } from "vitest";
import { safeNextPath, signInSchema, signUpSchema } from "./validation";

describe("AKN-01 daftar dengan email", () => {
  it("AKN-01 email disimpan huruf kecil dan tanpa spasi", () => {
    const parsed = signUpSchema.parse({ name: "Raka", email: "  Raka.Pratama@Gmail.COM ", password: "rahasia123" });
    expect(parsed.email).toBe("raka.pratama@gmail.com");
  });

  it("AKN-01 password kurang dari 8 karakter ditolak", () => {
    const result = signUpSchema.safeParse({ name: "Raka", email: "raka@gmail.com", password: "1234567" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("auth.errors.passwordTooShort");
  });

  it("AKN-01 password tepat 8 karakter diterima", () => {
    expect(signUpSchema.safeParse({ name: "Raka", email: "raka@gmail.com", password: "12345678" }).success).toBe(true);
  });

  it("AKN-01 email tidak valid ditolak", () => {
    expect(signInSchema.safeParse({ email: "bukan-email", password: "x" }).success).toBe(false);
  });
});

describe("Redirect setelah masuk", () => {
  it("menerima path internal", () => {
    expect(safeNextPath("/app/editor")).toBe("/app/editor");
  });

  it("menolak URL luar dan protocol-relative", () => {
    expect(safeNextPath("https://jahat.com")).toBe("/app");
    expect(safeNextPath("//jahat.com")).toBe("/app");
    expect(safeNextPath("/\\jahat.com")).toBe("/app");
    expect(safeNextPath(undefined)).toBe("/app");
  });
});
