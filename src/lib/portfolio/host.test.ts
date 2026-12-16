import { describe, expect, it } from "vitest";
import { portfolioRoute } from "./host";

const ROOT = "portofolioku.id";

describe("PUB-01 pemetaan subdomain ke portofolio", () => {
  it("PUB-01 subdomain produksi dipetakan ke portofolio", () => {
    expect(portfolioRoute("nadia.portofolioku.id", "/", ROOT)).toEqual({ kind: "subdomain", sub: "nadia", rest: "" });
    expect(portfolioRoute("Nadia.Portofolioku.id:443", "/cv", ROOT)).toEqual({ kind: "subdomain", sub: "nadia", rest: "/cv" });
  });

  it("PUB-01 domain utama, www, dan subdomain bertingkat bukan portofolio", () => {
    expect(portfolioRoute("portofolioku.id", "/", ROOT)).toEqual({ kind: "none" });
    expect(portfolioRoute("www.portofolioku.id", "/", ROOT)).toEqual({ kind: "none" });
    expect(portfolioRoute("a.b.portofolioku.id", "/", ROOT)).toEqual({ kind: "none" });
    expect(portfolioRoute("evilportofolioku.id", "/", ROOT)).toEqual({ kind: "none" });
  });

  it("PUB-01 aset build dan API di host subdomain diteruskan", () => {
    expect(portfolioRoute("nadia.portofolioku.id", "/_next/static/a.js", ROOT)).toEqual({ kind: "none" });
    expect(portfolioRoute("nadia.portofolioku.id", "/api/aset/x/800", ROOT)).toEqual({ kind: "none" });
  });

  it("PUB-01 jalur /p/nama dan subdomain localhost untuk pengembangan", () => {
    expect(portfolioRoute("localhost:3000", "/p/nadia", ROOT)).toEqual({ kind: "path", sub: "nadia", rest: "" });
    expect(portfolioRoute("localhost:3000", "/p/nadia/cv/", ROOT)).toEqual({ kind: "path", sub: "nadia", rest: "/cv" });
    expect(portfolioRoute("nadia.localhost:3000", "/", ROOT)).toEqual({ kind: "subdomain", sub: "nadia", rest: "" });
    expect(portfolioRoute("localhost:3000", "/app", ROOT)).toEqual({ kind: "none" });
  });
});
