import { describe, expect, it } from "vitest";

import { deltaPercent } from "./stats-rules";

describe("ADM-01 perubahan persen", () => {
  it("ADM-01 dibanding periode sebelumnya, null kalau sebelumnya nol", () => {
    expect(deltaPercent(15, 10)).toBe(50);
    expect(deltaPercent(5, 10)).toBe(-50);
    expect(deltaPercent(3, 0)).toBeNull();
  });
});
