import { describe, expect, it } from "vitest";
import { DEFAULT_FREE_SLUG, FREE_ENTITLEMENTS, PAID_ENTITLEMENTS } from "@/templates/catalog";
import { renderPlan } from "./render-plan";

describe("BR-19 halaman publik tidak pernah error karena status pembayaran", () => {
  it("BR-19 template gratis terbit dipakai apa adanya", () => {
    const plan = renderPlan({ slug: "arsip", isFree: true });
    expect(plan.meta.slug).toBe("arsip");
    expect(plan.fellBack).toBe(false);
    expect(plan.entitlements).toEqual(FREE_ENTITLEMENTS);
  });

  it("BR-19 template berbayar tanpa lisensi aktif dirender dengan template gratis default", () => {
    const plan = renderPlan({ slug: "arsip", isFree: false });
    expect(plan.meta.slug).toBe(DEFAULT_FREE_SLUG);
    expect(plan.fellBack).toBe(true);
    expect(plan.entitlements.showPlatformBadge).toBe(true);
  });

  it("BR-19 template berbayar dengan lisensi aktif memakai hak berbayar", () => {
    const plan = renderPlan({ slug: "arsip", isFree: false }, PAID_ENTITLEMENTS);
    expect(plan.meta.slug).toBe("arsip");
    expect(plan.entitlements).toEqual(PAID_ENTITLEMENTS);
  });

  it("BR-19 template yang dihapus atau tidak dikenal tetap menghasilkan halaman", () => {
    expect(renderPlan(null).meta.slug).toBe(DEFAULT_FREE_SLUG);
    expect(renderPlan({ slug: "tidak-ada", isFree: true }).fellBack).toBe(true);
  });

  it("BR-16 fallback halaman publik memakai template pengganti pilihan admin", () => {
    const plan = renderPlan({ slug: "garis", isFree: false }, null, "arsip");
    expect(plan.meta.slug).toBe("arsip");
    expect(plan.fellBack).toBe(true);
  });
});
