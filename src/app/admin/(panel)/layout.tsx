import { Suspense } from "react";
import { signOut } from "@/app/(auth)/actions";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireStaff } from "@/lib/auth/dal";
import { can, type AdminAction } from "@/lib/auth/roles";
import { t } from "@/lib/i18n";

const ITEMS: { href: string; key: "summary" | "templates" | "coupons" | "users" | "orders" | "licenses" | "moderation" | "settings" | "reports" | "audit"; action: AdminAction }[] = [
  { href: "/admin", key: "summary", action: "panel.view" },
  { href: "/admin/template", key: "templates", action: "templates.manage" },
  { href: "/admin/kupon", key: "coupons", action: "coupons.manage" },
  { href: "/admin/pengguna", key: "users", action: "users.view" },
  { href: "/admin/order", key: "orders", action: "orders.view" },
  { href: "/admin/lisensi", key: "licenses", action: "licenses.view" },
  { href: "/admin/moderasi", key: "moderation", action: "moderation.manage" },
  { href: "/admin/pengaturan", key: "settings", action: "settings.manage" },
  { href: "/admin/laporan", key: "reports", action: "orders.view" },
  { href: "/admin/audit", key: "audit", action: "settings.manage" },
];

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto grid w-full max-w-[1320px] gap-8 md:grid-cols-[180px_1fr] md:gap-12">
      <aside className="md:sticky md:top-8 md:self-start">
        <p className="font-serif text-2xl">{t("common.brand")}</p>
        <Suspense fallback={null}>
          <Nav />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

async function Nav() {
  const user = await requireStaff();
  const items = ITEMS.filter((i) => can(user.role, i.action)).map((i) => ({ href: i.href, label: t(`admin.nav.${i.key}`) }));
  return (
    <div className="mt-6 grid gap-6">
      <p className="font-mono text-xs text-abu">{t("admin.role", { role: user.role })}</p>
      <AdminNav items={items} />
      <form action={signOut}>
        <button type="submit" className="px-3 font-mono text-xs underline underline-offset-4">{t("common.signOut")}</button>
      </form>
    </div>
  );
}
