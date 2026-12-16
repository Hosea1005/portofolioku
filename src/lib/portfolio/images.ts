import "server-only";
import sharp from "sharp";
import { IMAGE_SIZES } from "./upload-rules";

/**
 * EDT-06: kompres jadi WebP 400/800/1600 px. `rotate()` menerapkan orientasi EXIF dulu,
 * lalu sharp tidak menyalin metadata apa pun (EXIF, GPS, ICC) karena withMetadata tidak dipanggil.
 */
export async function makeVariants(input: Uint8Array) {
  const base = sharp(input, { failOn: "error", limitInputPixels: 50_000_000 }).rotate();
  const meta = await base.metadata();
  const variants = await Promise.all(
    IMAGE_SIZES.map(async (size) => {
      const data = await base
        .clone()
        .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
        .webp({ quality: size === 400 ? 72 : 78 })
        .toBuffer();
      return { size, data };
    }),
  );
  return { width: meta.width ?? 0, height: meta.height ?? 0, variants };
}
