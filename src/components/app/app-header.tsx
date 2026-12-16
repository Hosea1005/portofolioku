import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { t } from "@/lib/i18n";

/** Header area pengguna. Gelap, menyatu dengan bagian atas dasbor. */
export function AppHeader() {
  return (
    <header className="mx-auto flex w-full max-w-[1320px] items-center gap-6 px-5 py-5 md:px-10">
      <Link href="/app" className="font-serif text-2xl leading-none">{t("common.brand")}</Link>
      <nav aria-label={t("app.nav.label")} className="flex items-center gap-5 text-[15px]">
        <Link href="/app" className="hover:underline">{t("app.nav.dashboard")}</Link>
        <Link href="/app/editor" className="hover:underline">{t("app.nav.editor")}</Link>
        <Link href="/template" className="hidden hover:underline sm:inline">{t("app.nav.templates")}</Link>
        <Link href="/app/koleksi" className="hover:underline">{t("app.nav.collection")}</Link>
        <Link href="/app/pengaturan" className="hover:underline">{t("app.nav.settings")}</Link>
      </nav>
      <form action={signOut} className="ml-auto">
        <button type="submit" className="text-[15px] text-abu underline-offset-4 hover:text-latar hover:underline">
          {t("common.signOut")}
        </button>
      </form>
    </header>
  );
}
