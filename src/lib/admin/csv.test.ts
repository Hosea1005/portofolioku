import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("ekspor CSV", () => {
  it("ADM-09 sel dengan koma, kutip, dan baris baru dibungkus kutip", () => {
    expect(csvCell('Nadia, "UI"')).toBe('"Nadia, ""UI"""');
    expect(csvCell(49000)).toBe("49000");
    expect(csvCell(null)).toBe("");
  });

  it("ADM-09 rumus spreadsheet tidak dieksekusi", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvCell("-1")).toBe("'-1");
  });

  it("ADM-09 baris diakhiri CRLF", () => {
    expect(toCsv(["a", "b"], [[1, 2]])).toBe("a,b\r\n1,2\r\n");
  });
});
