import { describe, expect, it } from "vitest";
import { dueReminders, renewLinkExpiresAt, reminderSchedule, type ReminderKind } from "./licensing";
import { createRenewToken, verifyRenewToken } from "./renew-token";

// Habis 22 Jan 2027 23.59.59 WIB = 22 Jan 16.59.59 UTC.
const lic = {
  startsAt: new Date("2026-12-22T05:00:00Z"),
  expiresAt: new Date("2027-01-22T16:59:59Z"),
  lockedRenewalPrice: 25_000,
  revokedAt: null,
};
const none = new Set<ReminderKind>();

describe("pengingat", () => {
  it("NTF-01 jadwal H-7, H-3, H-0, hari ke-1, ke-4, ke-7 pukul 09.00 WIB", () => {
    const s = reminderSchedule(lic).map((r) => [r.kind, r.at.toISOString()]);
    expect(s).toEqual([
      ["h7", "2027-01-15T02:00:00.000Z"],
      ["h3", "2027-01-19T02:00:00.000Z"],
      ["h0", "2027-01-22T02:00:00.000Z"],
      ["g1", "2027-01-23T02:00:00.000Z"],
      ["g4", "2027-01-26T02:00:00.000Z"],
      ["g7", "2027-01-29T02:00:00.000Z"],
    ]);
  });

  it("NTF-01 pengingat jatuh tempo pukul 09.00 WIB, tidak sebelumnya, dan tidak dikirim dua kali", () => {
    expect(dueReminders(lic, new Date("2027-01-15T01:59:00Z"), none)).toEqual([]);
    expect(dueReminders(lic, new Date("2027-01-15T02:00:00Z"), none).map((r) => r.kind)).toEqual(["h7"]);
    expect(dueReminders(lic, new Date("2027-01-15T09:00:00Z"), new Set<ReminderKind>(["h7"]))).toEqual([]);
  });

  it("NTF-01 pengingat yang terlambat lebih dari sehari dilewati", () => {
    expect(dueReminders(lic, new Date("2027-01-16T02:00:01Z"), none)).toEqual([]);
  });

  it("NTF-01 setelah perpanjangan, pengingat berikutnya dibatalkan karena jadwal mengikuti tanggal habis baru", () => {
    const renewed = { ...lic, expiresAt: new Date("2027-02-22T16:59:59Z") };
    expect(dueReminders(renewed, new Date("2027-01-19T02:00:00Z"), none)).toEqual([]);
    expect(dueReminders(renewed, new Date("2027-01-23T02:00:00Z"), none)).toEqual([]);
  });

  it("NTF-01 masa tenggang mendapat pengingat hari ke-1, ke-4, ke-7", () => {
    expect(dueReminders(lic, new Date("2027-01-23T03:00:00Z"), none).map((r) => r.kind)).toEqual(["g1"]);
    expect(dueReminders(lic, new Date("2027-01-29T03:00:00Z"), none).map((r) => r.kind)).toEqual(["g7"]);
  });

  it("NTF-01 lisensi yang dicabut tidak mendapat pengingat", () => {
    expect(dueReminders({ ...lic, revokedAt: new Date("2027-01-01T00:00:00Z") }, new Date("2027-01-15T02:00:00Z"), none)).toEqual([]);
  });

  it("NTF-03 token link bayar berlaku 10 hari dan tidak bisa dipalsukan", () => {
    const now = new Date("2027-01-15T02:00:00Z");
    const id = "6f1c2c8e-3b1a-4c55-9a52-1d3b0c9e7a10";
    const token = createRenewToken(id, renewLinkExpiresAt(now), "rahasia");
    expect(verifyRenewToken(token, now, "rahasia")).toEqual({ licenseId: id });
    expect(verifyRenewToken(token, new Date("2027-01-25T01:59:00Z"), "rahasia")).toEqual({ licenseId: id });
    expect(verifyRenewToken(token, new Date("2027-01-25T02:00:01Z"), "rahasia")).toBeNull();
    expect(verifyRenewToken(token, now, "rahasia-lain")).toBeNull();
    const [, exp, mac] = token.split(".");
    expect(verifyRenewToken(`6f1c2c8e-3b1a-4c55-9a52-1d3b0c9e7a11.${exp}.${mac}`, now, "rahasia")).toBeNull();
    expect(verifyRenewToken("sampah", now, "rahasia")).toBeNull();
  });
});
