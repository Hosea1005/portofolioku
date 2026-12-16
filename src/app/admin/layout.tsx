import type { Metadata } from "next";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: `${t("admin.title")} · ${t("common.brand")}`,
  robots: { index: false, follow: false },
};

// Pemeriksaan peran pertama ada di src/proxy.ts (memberi HTTP 404 asli).
// Setiap halaman admin memanggil requireStaff() lagi sebagai lapisan kedua.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="flex flex-1 flex-col px-6 py-10 md:px-12">{children}</div>;
}
