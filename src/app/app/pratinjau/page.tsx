"use client";

import { useEffect, useState } from "react";
import type { PreviewMessage } from "@/components/editor/preview-protocol";
import { getTemplateOrDefault } from "@/templates";

/**
 * Pratinjau langsung untuk editor (EDT-04), dimuat di iframe supaya breakpoint template
 * mengikuti lebar desktop atau HP yang dipilih. Isi datang lewat postMessage dari origin yang sama.
 */
export default function PreviewFrame() {
  const [data, setData] = useState<PreviewMessage | null>(null);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const msg = event.data as PreviewMessage;
      if (msg?.type === "pk-preview") setData(msg);
    }
    // Tautan di pratinjau tidak membawa pergi dari editor; tautan jangkar tetap jalan.
    function onClick(event: MouseEvent) {
      const a = (event.target as HTMLElement).closest("a");
      if (a && !a.getAttribute("href")?.startsWith("#")) event.preventDefault();
    }
    window.addEventListener("message", onMessage);
    document.addEventListener("click", onClick);
    window.parent.postMessage({ type: "pk-ready" }, window.location.origin);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", onClick);
    };
  }, []);

  if (!data) return null;
  const { Component } = getTemplateOrDefault(data.slug);
  return (
    <Component
      content={data.content}
      theme={data.theme}
      entitlements={data.entitlements}
      assetUrl={(id, size) => `/api/aset/${id}/${size}`}
      cvUrl={data.content.contact.cv_asset_id ? `/api/aset/${data.content.contact.cv_asset_id}/cv` : null}
      badgeHref="/"
      preview={data.watermark}
    />
  );
}
