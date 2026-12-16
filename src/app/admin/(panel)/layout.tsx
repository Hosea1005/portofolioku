import { count, eq } from "drizzle-orm";
import { Suspense } from "react";
import { signOut } from "@/app/(auth)/actions";
import { getDb } from "@/db";
import { abuseReports, orders } from "@/db/schema";
import { AdminFrame, AdminNav, type NavGroup } from "@/components/admin/admin-nav";
import { requireStaff } from "@/lib/auth/dal";
import { can, type AdminAction } from "@/lib/auth/roles";
import { t } from "@/lib/i18n";

type Key = "summary" | "templates" | "coupons" | "users" | "orders" | "licenses" | "moderation" | "settings" | "reports" | "audit";
type Item = { href: string; key: Key; action: AdminAction };

const GROUPS: { key: "overview" | "business" | "people" | "system"; items: Item[] }[] = [
  { key: "overview", items: [{ href: "/admin", key: "summary", action: "panel.view" }] },
  {
    key: "business",
    items: [
      { href: "/admin/order", key: "orders", action: "orders.view" },
      { href: "/admin/lisensi", key: "licenses", action: "licenses.view" },
      { href: "/admin/template", key: "templates", action: "templates.manage" },
      { href: "/admin/kupon", key: "coupons", action: "coupons.manage" },
      { href: "/admin/laporan", key: "reports", action: "orders.view" },
    ],
  },
  {
    key: "people",
    items: [
      { href: "/admin/pengguna", key: "users", action: "users.view" },
      { href: "/admin/moderasi", key: "moderation", action: "moderation.manage" },
    ],
  },
  {
    key: "system",
    items: [
      { href: "/admin/pengaturan", key: "settings", action: "settings.manage" },
      { href: "/admin/audit", key: "audit", action: "settings.manage" },
    ],
  },
];

const TITLES = Object.fromEntries(GROUPS.flatMap((g) => g.items.map((i) => [i.href, t(`admin.nav.${i.key}`)])));

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <aside className="section-gelap flex shrink-0 flex-col gap-6 px-4 py-5 md:sticky md:top-0 md:h-screen md:w-[240px] md:overflow-y-auto md:px-4 md:py-7">
        <div className="flex items-baseline justify-between px-3">
          <p className="font-serif text-[26px] leading-none">{t("common.brand")}</p>
          <span className="font-mono text-[11px] text-abu">admin</span>
        </div>
        <Suspense fallback={null}>
          <Nav />
        </Suspense>
      </aside>
      <div className="min-w-0 flex-1 bg-latar-2">
        <AdminFrame titles={TITLES}>{children}</AdminFrame>
      </div>
    </div>
  );
}

async function Nav() {
  const user = await requireStaff();
  const db = getDb();
  const [[review], [reports]] = await Promise.all([
    db.select({ n: count() }).from(orders).where(eq(orders.status, "needs_review")),
    db.select({ n: count() }).from(abuseReports).where(eq(abuseReports.status, "open")),
  ]);
  const badges: Partial<Record<Key, number>> = { orders: review?.n ?? 0, moderation: reports?.n ?? 0 };
  const groups: NavGroup[] = GROUPS.map((g) => ({
    label: t(`admin.navGroups.${g.key}`),
    items: g.items.filter((i) => can(user.role, i.action)).map((i) => ({ href: i.href, label: t(`admin.nav.${i.key}`), badge: badges[i.key] })),
  })).filter((g) => g.items.length);
  return (
    <>
      <AdminNav groups={groups} />
      <div className="flex items-center justify-between gap-4 border-t border-tinta-2 px-3 pt-4 md:mt-auto md:block">
        <div className="min-w-0">
          <p className="truncate text-[14px]">{user.name || user.email}</p>
          <p className="mt-0.5 font-mono text-[11px] text-abu">{t("admin.role", { role: user.role })}</p>
        </div>
        <form action={signOut} className="md:mt-3">
          <button type="submit" className="font-mono text-xs text-abu underline underline-offset-4 hover:text-latar">{t("common.signOut")}</button>
        </form>
      </div>
    </>
  );
}
