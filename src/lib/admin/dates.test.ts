import { describe, expect, it } from "vitest";
import { endOfWibDate, startOfWibDate, toWibDateInput } from "./dates";

describe("tanggal formulir admin", () => {
  it("BR-24 kupon berlaku dari 00.00 sampai 23.59.59 WIB", () => {
    expect(startOfWibDate("2027-01-10")?.toISOString()).toBe("2027-01-09T17:00:00.000Z");
    expect(endOfWibDate("2027-01-10")?.toISOString()).toBe("2027-01-10T16:59:59.000Z");
    expect(toWibDateInput(new Date("2027-01-10T16:59:59Z"))).toBe("2027-01-10");
    expect(startOfWibDate("10/01/2027")).toBeNull();
  });
});
