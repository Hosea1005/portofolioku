"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { publishAction } from "@/app/app/actions";
import { t, type MessageKey } from "@/lib/i18n";

/**
 * Tombol terbit di header editor. Draf disimpan dulu, lalu server membuat versi baru.
 * Terbit pertama membuka halaman perayaan; terbit berikutnya cukup pesan singkat.
 */
export function PublishButton({
  emailVerified,
  isPublished,
  pending,
  flush,
  hasUnsaved,
  onPublished,
}: {
  emailVerified: boolean;
  isPublished: boolean;
  pending: boolean;
  flush: () => Promise<void>;
  hasUnsaved: () => boolean;
  onPublished: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ key: MessageKey; tone: "info" | "error" }>();

  async function publish() {
    setNotice(undefined);
    if (!emailVerified) {
      setNotice({ key: "publish.unverified", tone: "error" });
      return;
    }
    setBusy(true);
    try {
      await flush();
      if (hasUnsaved()) {
        setNotice({ key: "publish.notSaved", tone: "error" });
        return;
      }
      const result = await publishAction();
      if (result.ok) {
        onPublished();
        if (result.first) {
          router.push("/app/terbit");
          return;
        }
        setNotice({ key: "publish.updated", tone: "info" });
        return;
      }
      const keys: Record<string, MessageKey> = { unverified: "publish.unverified", invalid: "publish.invalid" };
      setNotice({ key: keys[result.reason] ?? "publish.failed", tone: "error" });
    } catch {
      setNotice({ key: "publish.failed", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  const label = busy ? t("publish.busy") : !isPublished ? t("publish.first") : pending ? t("publish.again") : t("publish.upToDate");

  return (
    <div className="relative flex items-center gap-3">
      {isPublished && pending && !busy ? (
        <span className="hidden font-mono text-xs text-abu lg:inline">{t("publish.pending")}</span>
      ) : null}
      <button
        type="button"
        onClick={publish}
        disabled={busy || (isPublished && !pending)}
        className="tombol-isi min-h-10 px-4 text-[15px] disabled:opacity-50"
      >
        {label}
      </button>
      {notice ? (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className="absolute right-0 top-[calc(100%+12px)] z-30 w-[min(340px,calc(100vw-32px))] rounded-kartu border border-garis bg-latar p-4 text-[15px] leading-normal"
        >
          {notice.key === "publish.unverified" ? <p className="mb-1 font-medium">{t("publish.unverifiedTitle")}</p> : null}
          <p className={notice.tone === "error" && notice.key !== "publish.unverified" ? "" : "text-abu"}>
            {notice.tone === "error" && notice.key !== "publish.unverified" ? "! " : ""}
            {t(notice.key)}
          </p>
          <button type="button" onClick={() => setNotice(undefined)} className="mt-3 font-mono text-xs underline underline-offset-4">
            {t("publish.close")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
