"use client";

import { t } from "@/lib/i18n";

/** Tombol terbit. Aksi terbit dipasang di tahap publikasi. */
export function PublishButton({ emailVerified }: { emailVerified: boolean }) {
  return (
    <button type="button" className="tombol-isi min-h-10 px-4 text-[15px]" data-verified={emailVerified}>
      {t("editor.publish")}
    </button>
  );
}
