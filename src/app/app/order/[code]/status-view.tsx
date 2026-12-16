"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { paySnap } from "@/components/app/snap";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";

type Status = "pending" | "paid" | "expired" | "failed" | "refunded" | "needs_review";

const POLL_MS = 3000;
const POLL_FOR_MS = 120_000;

export function OrderStatusView(props: {
  code: string;
  initialStatus: Status;
  initialExpiresAt: string | null;
  portfolioUrl: string | null;
  resume: { token: string; redirectUrl: string; snapSrc: string; clientKey: string } | null;
}) {
  const [status, setStatus] = useState<Status>(props.initialStatus);
  const [expiresAt, setExpiresAt] = useState(props.initialExpiresAt);
  const [gaveUp, setGaveUp] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (status !== "pending") return;
    const started = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - started > POLL_FOR_MS) {
        clearInterval(timer);
        setGaveUp(true);
        return;
      }
      const res = await fetch(`/api/orders/${props.code}`, { cache: "no-store" }).catch(() => null);
      if (!res?.ok) return;
      const data = (await res.json()) as { status: Status; licenseExpiresAt: string | null };
      setExpiresAt(data.licenseExpiresAt);
      setStatus(data.status);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [status, props.code, round]);

  const title =
    status === "paid" && expiresAt ? t("order.paid", { date: formatJakartaDate(new Date(expiresAt)) }) : t(`order.${status}`);
  const body = status === "pending" ? (gaveUp ? t("order.pendingLong") : t("order.pendingBody")) : t(`order.${status}Body`);

  return (
    <div aria-live="polite">
      <h1 className="mt-6 max-w-[18ch] font-serif text-[48px] leading-[0.95] md:text-[80px]">{title}</h1>
      <p className="mt-6 max-w-[52ch] text-lg text-abu">{body}</p>
      <p className="mt-4 font-mono text-xs text-abu">{t("order.code", { code: props.code })}</p>
      <div className="mt-10 flex flex-wrap items-center gap-4">
        {status === "paid" ? (
          <>
            {props.portfolioUrl ? (
              <a href={props.portfolioUrl} target="_blank" rel="noopener" className="tombol-isi">
                {t("order.view")} <span aria-hidden className="panah">→</span>
              </a>
            ) : null}
            <Link href="/app/editor" className={props.portfolioUrl ? "tombol-garis" : "tombol-isi"}>{t("order.edit")}</Link>
          </>
        ) : status === "pending" && props.resume ? (
          <button
            type="button"
            className="tombol-isi"
            onClick={() => void paySnap({ src: props.resume!.snapSrc, clientKey: props.resume!.clientKey, token: props.resume!.token, redirectUrl: props.resume!.redirectUrl, done: () => {
                  setGaveUp(false);
                  setRound((r) => r + 1);
                },
              })}
          >
            {t("order.continue")}
          </button>
        ) : status !== "pending" ? (
          <Link href="/template" className="tombol-isi">{t("order.again")}</Link>
        ) : null}
        <Link href="/app/transaksi" className="text-[15px] underline-offset-4 hover:underline">{t("order.history")}</Link>
      </div>
    </div>
  );
}
