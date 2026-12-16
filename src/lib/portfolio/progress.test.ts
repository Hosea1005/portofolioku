import { describe, expect, it } from "vitest";
import { SAMPLE_UIUX } from "@/templates/sample";
import { portfolioProgress } from "./progress";
import { emptyContent } from "./schema";

describe("kelengkapan portofolio di dasbor", () => {
  it("portofolio kosong hanya punya langkah yang belum selesai", () => {
    const p = portfolioProgress(emptyContent("Raka"), { emailVerified: false, published: false });
    expect(p.done).toBe(0);
    expect(p.percent).toBe(0);
    expect(p.steps[0].key).toBe("verifyEmail");
  });

  it("isi contoh yang lengkap dan sudah terbit mendekati 100%", () => {
    const p = portfolioProgress(SAMPLE_UIUX, { emailVerified: true, published: true });
    const missing = p.steps.filter((s) => !s.done).map((s) => s.key);
    expect(missing).toEqual(["photo", "cv"]);
    expect(p.percent).toBe(80);
  });

  it("proyek tersembunyi tidak dihitung", () => {
    const c = { ...SAMPLE_UIUX, projects: SAMPLE_UIUX.projects.map((x) => ({ ...x, hidden: true })) };
    const p = portfolioProgress(c, { emailVerified: true, published: false });
    expect(p.steps.find((s) => s.key === "firstProject")?.done).toBe(false);
  });
});
