import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { deleteFile, getFile, isSafeKey, putFile } = await import("./storage");

describe("Penyimpanan file lokal", () => {
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "portofolioku-"));
    process.env.STORAGE_DIR = dir;
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("menolak kunci yang bisa keluar dari folder penyimpanan", () => {
    expect(isSafeKey("users/abc/images/1-800.webp")).toBe(true);
    expect(isSafeKey("../etc/passwd")).toBe(false);
    expect(isSafeKey("users/../../rahasia")).toBe(false);
    expect(isSafeKey("/etc/passwd")).toBe(false);
    expect(isSafeKey("C:\\Windows")).toBe(false);
    expect(isSafeKey("users/abc/..cv.pdf")).toBe(false);
  });

  it("menyimpan, membaca, dan menghapus file", async () => {
    await putFile("users/u1/cv.pdf", new TextEncoder().encode("isi"));
    expect((await getFile("users/u1/cv.pdf"))?.toString()).toBe("isi");
    await deleteFile("users/u1/cv.pdf");
    expect(await getFile("users/u1/cv.pdf")).toBeNull();
  });

  it("putFile dengan kunci berbahaya gagal", async () => {
    await expect(putFile("../keluar.txt", new Uint8Array())).rejects.toThrow();
  });
});
