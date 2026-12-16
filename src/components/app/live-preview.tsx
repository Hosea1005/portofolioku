"use client";

import { useEffect, useRef } from "react";
import type { PreviewMessage } from "@/components/editor/preview-protocol";

/** Iframe /app/pratinjau yang diisi lewat postMessage. Dipakai dasbor (bingkai browser). */
export function LivePreview({ message, title, className }: { message: PreviewMessage; title: string; className?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const send = () => frame.current?.contentWindow?.postMessage(message, window.location.origin);
    const onReady = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === "pk-ready") send();
    };
    window.addEventListener("message", onReady);
    send();
    return () => window.removeEventListener("message", onReady);
  }, [message]);
  return <iframe ref={frame} src="/app/pratinjau" title={title} tabIndex={-1} className={className} />;
}
