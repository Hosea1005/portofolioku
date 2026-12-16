import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { makeVariants } = await import("./images");

describe("EDT-06 kompres gambar", () => {
  it("EDT-06 membuat WebP 400, 800, 1600 px dan membuang EXIF termasuk lokasi", async () => {
    const input = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#777" } })
      .jpeg()
      .withExif({ IFD0: { Make: "Kamera" }, IFD3: { GPSLatitudeRef: "S", GPSLatitude: "6/1 12/1 0/1" } })
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const { variants } = await makeVariants(input);
    expect(variants.map((v) => v.size)).toEqual([400, 800, 1600]);
    for (const v of variants) {
      const meta = await sharp(v.data).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBe(v.size);
      expect(meta.exif).toBeUndefined();
    }
  });

  it("EDT-06 gambar kecil tidak diperbesar", async () => {
    const input = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#111" } }).png().toBuffer();
    const { variants } = await makeVariants(input);
    for (const v of variants) expect((await sharp(v.data).metadata()).width).toBe(300);
  });
});
