import { describe, expect, it } from "vitest";
import { can, isStaff } from "./roles";

describe("Peran panel admin", () => {
  it("pengguna biasa bukan staf, jadi /admin memberi 404", () => {
    expect(isStaff("user")).toBe(false);
    expect(can("user", "panel.view")).toBe(false);
  });

  it("support bisa melihat pengguna, order, lisensi, dan moderasi", () => {
    expect(can("support", "users.view")).toBe(true);
    expect(can("support", "orders.view")).toBe(true);
    expect(can("support", "licenses.view")).toBe(true);
    expect(can("support", "moderation.manage")).toBe(true);
  });

  it("support tidak bisa mengubah harga, kupon, atau template", () => {
    expect(can("support", "prices.manage")).toBe(false);
    expect(can("support", "coupons.manage")).toBe(false);
    expect(can("support", "templates.manage")).toBe(false);
  });

  it("admin bisa semua kecuali mengelola admin dan kunci Midtrans", () => {
    expect(can("admin", "prices.manage")).toBe(true);
    expect(can("admin", "admins.manage")).toBe(false);
    expect(can("admin", "payment_keys.manage")).toBe(false);
  });

  it("owner bisa semuanya", () => {
    expect(can("owner", "admins.manage")).toBe(true);
    expect(can("owner", "payment_keys.manage")).toBe(true);
  });
});
