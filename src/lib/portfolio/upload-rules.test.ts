import { describe, expect, it } from "vitest";
import { CV_MAX_BYTES, IMAGE_MAX_BYTES, imageKey, sniffType, uploadProblem } from "./upload-rules";

describe("EDT-06 dan EDT-10 unggahan", () => {
  it("EDT-06 menerima JPG, PNG, WebP sampai 10 MB", () => {
    expect(uploadProblem("image", "image/jpeg", 1000)).toBeNull();
    expect(uploadProblem("image", "image/webp", IMAGE_MAX_BYTES)).toBeNull();
    expect(uploadProblem("image", "image/gif", 1000)).toBe("imageType");
    expect(uploadProblem("image", "image/png", IMAGE_MAX_BYTES + 1)).toBe("imageTooBig");
  });

  it("EDT-10 CV hanya PDF sampai 5 MB", () => {
    expect(uploadProblem("pdf", "application/pdf", CV_MAX_BYTES)).toBeNull();
    expect(uploadProblem("pdf", "application/pdf", CV_MAX_BYTES + 1)).toBe("pdfTooBig");
    expect(uploadProblem("pdf", "image/png", 10)).toBe("pdfType");
    expect(uploadProblem("pdf", "application/pdf", 0)).toBe("empty");
  });

  it("EDT-06 jenis file dibaca dari isi, bukan dari nama", () => {
    expect(sniffType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(sniffType(new TextEncoder().encode("%PDF-1.7"))).toBe("application/pdf");
    expect(sniffType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });

  it("kunci file selalu di folder pemiliknya", () => {
    expect(imageKey("u1", "a1", 800)).toBe("users/u1/images/a1-800.webp");
  });
});
