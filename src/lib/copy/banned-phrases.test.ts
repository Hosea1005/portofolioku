import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findBannedPhrases } from "./banned-phrases";

const messagesDir = join(process.cwd(), "src", "messages");

describe("Copy bebas frasa terlarang (kriteria penerimaan desain dan copy)", () => {
  for (const file of readdirSync(messagesDir).filter((f) => f.endsWith(".json"))) {
    it(`${file} tidak memuat frasa terlarang`, () => {
      const text = readFileSync(join(messagesDir, file), "utf8");
      expect(findBannedPhrases(text)).toEqual([]);
    });
  }

  it("pendeteksi menangkap frasa klise", () => {
    expect(findBannedPhrases("Wujudkan impianmu ke Next Level!")).toEqual([
      "wujudkan impianmu",
      "next level",
    ]);
  });
});
