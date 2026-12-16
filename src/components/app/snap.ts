"use client";

/** Memuat snap.js Midtrans sekali. Client Key boleh di browser; Server Key tidak pernah. */
type SnapCallbacks = { onSuccess?: () => void; onPending?: () => void; onError?: () => void; onClose?: () => void };
declare global {
  interface Window {
    snap?: { pay: (token: string, callbacks: SnapCallbacks) => void };
  }
}

let loading: Promise<void> | null = null;

export function loadSnap(src: string, clientKey: string): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("server"));
  if (window.snap) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.dataset.clientKey = clientKey;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error("snap.js gagal dimuat"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Buka popup Snap; semua penutupan popup mengarah ke halaman status (redirect tidak mengubah status). */
export async function paySnap(opts: { src: string; clientKey: string; token: string; redirectUrl: string; done: () => void }) {
  try {
    await loadSnap(opts.src, opts.clientKey);
    window.snap!.pay(opts.token, { onSuccess: opts.done, onPending: opts.done, onError: opts.done, onClose: opts.done });
  } catch {
    window.location.href = opts.redirectUrl;
  }
}
