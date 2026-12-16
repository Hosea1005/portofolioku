import Link from "next/link";
import { t } from "@/lib/i18n";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="px-6 py-5 md:px-12">
        <Link href="/" className="font-serif text-2xl">
          {t("common.brand")}
        </Link>
      </header>
      <main className="flex flex-1 justify-center px-6 pb-16 pt-8 md:pt-16">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}
