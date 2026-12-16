import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/(auth)/actions";
import { requireUser } from "@/lib/auth/dal";
import { t } from "@/lib/i18n";
import { ResendVerification } from "./resend-verification";

export const metadata: Metadata = { title: `${t("app.title")} · ${t("common.brand")}` };

export default function DashboardPage() {
  return (
    <main className="flex flex-1 flex-col px-6 py-10 md:px-12">
      <header className="flex items-center justify-between">
        <span className="font-serif text-2xl">{t("common.brand")}</span>
        <form action={signOut}>
          <button type="submit" className="text-sm underline underline-offset-4">
            {t("common.signOut")}
          </button>
        </form>
      </header>
      <Suspense fallback={<p className="mt-12 text-abu">{t("common.loading")}</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  const user = await requireUser();
  return (
    <section className="mt-12 max-w-[68ch]">
      <h1 className="text-[28px] font-medium tracking-[-0.02em] md:text-[40px]">
        {t("app.greeting", { name: user.name })}
      </h1>
      {!user.emailVerified ? (
        <div role="status" className="mt-6 border-l-2 border-tinta pl-4">
          <p>{t("app.unverified")}</p>
          <ResendVerification email={user.email} />
        </div>
      ) : null}
      <p className="mt-6 text-abu">{t("app.next")}</p>
    </section>
  );
}
