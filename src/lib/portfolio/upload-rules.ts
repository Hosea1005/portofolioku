/**
 * EDT-06 dan EDT-10: batas unggahan. Fungsi murni supaya bisa dites dan dipakai klien
 * untuk pesan cepat sebelum file dikirim. Server tetap memeriksa ulang isi file (magic bytes).
 */
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const CV_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_SIZES = [400, 800, 1600] as const;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type UploadKind = "image" | "pdf";
export type UploadProblem = "imageType" | "imageTooBig" | "pdfType" | "pdfTooBig" | "empty";

export function uploadProblem(kind: UploadKind, type: string, bytes: number): UploadProblem | null {
  if (bytes <= 0) return "empty";
  if (kind === "image") {
    if (!(IMAGE_TYPES as readonly string[]).includes(type)) return "imageType";
    if (bytes > IMAGE_MAX_BYTES) return "imageTooBig";
    return null;
  }
  if (type !== "application/pdf") return "pdfType";
  if (bytes > CV_MAX_BYTES) return "pdfTooBig";
  return null;
}

/** Jenis file dari byte awalnya, bukan dari nama atau header yang dikirim klien. */
export function sniffType(head: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  const b = head;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "image/png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "image/webp";
  if (b.length >= 5 && ascii(b, 0, 5) === "%PDF-") return "application/pdf";
  return null;
}

function ascii(b: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...b.slice(start, end));
}

/** Kunci penyimpanan, selalu di bawah folder milik pengguna. */
export function imageKey(userId: string, assetId: string, size: number) {
  return `users/${userId}/images/${assetId}-${size}.webp`;
}
export function cvKey(userId: string, assetId: string) {
  return `users/${userId}/cv/${assetId}.pdf`;
}
