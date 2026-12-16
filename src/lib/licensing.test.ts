import { describe, expect, it } from "vitest";
import { addOneMonth, licenseStatus } from "./licensing";

// Waktu ditulis dalam WIB (+07:00) supaya cocok dengan tabel contoh di PRD.
const wib = (iso: string) => new Date(`${iso}+07:00`);

describe("BR-10 tambah 1 bulan kalender", () => {
  it("BR-10 beli 10 Jan habis 10 Feb pukul 23.59.59 WIB", () => {
    expect(addOneMonth(wib("2027-01-10T14:00:00"))).toEqual(wib("2027-02-10T23:59:59"));
  });

  it("BR-10 tanggal 31 Jan jatuh ke hari terakhir Februari", () => {
    expect(addOneMonth(wib("2027-01-31T08:00:00"))).toEqual(wib("2027-02-28T23:59:59"));
  });

  it("BR-10 tahun kabisat memakai 29 Feb", () => {
    expect(addOneMonth(wib("2028-01-31T08:00:00"))).toEqual(wib("2028-02-29T23:59:59"));
  });

  it("BR-10 Desember pindah ke Januari tahun berikutnya", () => {
    expect(addOneMonth(wib("2027-12-15T08:00:00"))).toEqual(wib("2028-01-15T23:59:59"));
  });

  it("BR-09 bayar dini hari WIB dihitung dari tanggal WIB, bukan UTC", () => {
    // 1 Mar 01.00 WIB = 28 Feb 18.00 UTC. Harus dihitung dari 1 Mar.
    expect(addOneMonth(wib("2027-03-01T01:00:00"))).toEqual(wib("2027-04-01T23:59:59"));
  });

  it("BR-12 perpanjangan menambah dari expires_at lama", () => {
    expect(addOneMonth(wib("2027-02-10T23:59:59"))).toEqual(wib("2027-03-10T23:59:59"));
  });
});

describe("BR-14 status lisensi dihitung dari waktu", () => {
  const expiresAt = wib("2027-03-10T23:59:59");

  it("BR-14 active sampai detik terakhir expires_at", () => {
    expect(licenseStatus(expiresAt, wib("2027-03-10T23:59:59"))).toBe("active");
  });

  it("BR-14 grace selama 7 hari setelah habis", () => {
    expect(licenseStatus(expiresAt, wib("2027-03-11T00:00:00"))).toBe("grace");
    expect(licenseStatus(expiresAt, wib("2027-03-17T23:59:59"))).toBe("grace");
  });

  it("BR-14 expired di hari ke-8, sesuai contoh 18 Mar di PRD", () => {
    expect(licenseStatus(expiresAt, wib("2027-03-18T00:00:00"))).toBe("expired");
  });
});
