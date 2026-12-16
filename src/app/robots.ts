import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

/** Area pengguna, admin, API, dan pratinjau contoh tidak diindeks. Portofolio publik boleh. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/admin", "/api/", "/contoh/", "/masuk", "/daftar"] }],
    host: siteUrl(),
  };
}
