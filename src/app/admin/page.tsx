import { Suspense } from "react";
import { signOut } from "@/app/(auth)/actions";
import { requireStaff } from "@/lib/auth/dal";
import { t } from "@/lib/i18n";

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
      <AdminHome />
    </Suspense>
  );
}

async function AdminHome() {
  const user = await requireStaff();
  return (
    <>
      <header className="flex items-center justify-between">
        <div className="flex items-baseline gap-4">
          <h1 className="text-[28px] font-medium tracking-[-0.02em]">{t("admin.title")}</h1>
          <span className="font-mono text-xs text-abu">{t("admin.role", { role: user.role })}</span>
        </div>
        <form action={signOut}>
          <button type="submit" className="text-sm underline underline-offset-4">
            {t("common.signOut")}
          </button>
        </form>
      </header>
      <p className="mt-10 max-w-[68ch] text-abu">{t("admin.empty")}</p>
    </>
  );
}
