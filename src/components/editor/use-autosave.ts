"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; at: Date }
  | { kind: "failed" }
  | { kind: "offline" }
  | { kind: "invalid" };

type SaveResult = { ok: true; savedAt: string } | { ok: false; reason: string };

const DEBOUNCE_MS = 1000; // EDT-02: 1 detik setelah berhenti mengetik
const MAX_RETRY_MS = 30_000;

/**
 * EDT-02: simpan otomatis dengan cadangan localStorage.
 * - Disimpan 1 detik setelah perubahan terakhir.
 * - Offline atau gagal: isi disimpan di perangkat dan dikirim ulang saat online / dengan jeda bertambah.
 * - Menutup tab saat ada perubahan belum tersimpan memicu peringatan browser.
 */
export function useAutosave<T>({
  storageKey,
  value,
  isValid,
  save,
  initialSavedAt,
}: {
  storageKey: string;
  value: T;
  isValid: (v: T) => boolean;
  save: (v: T) => Promise<SaveResult>;
  initialSavedAt: Date;
}) {
  const [state, setState] = useState<SaveState>({ kind: "saved", at: initialSavedAt });
  const latest = useRef(value);
  const dirty = useRef(false);
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const retryDelay = useRef(2000);
  const first = useRef(true);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const schedule = useCallback((delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), delay);
  }, []);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!dirty.current || inFlight.current) return;
    const snapshot = latest.current;
    if (!isValid(snapshot)) {
      setState({ kind: "invalid" });
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setState({ kind: "offline" });
      return;
    }
    inFlight.current = true;
    setState({ kind: "saving" });
    let result: SaveResult;
    try {
      result = await save(snapshot);
    } catch {
      result = { ok: false, reason: "network" };
    }
    inFlight.current = false;

    if (result.ok) {
      retryDelay.current = 2000;
      if (latest.current === snapshot) {
        dirty.current = false;
        try {
          localStorage.removeItem(storageKey);
        } catch {}
      }
      setState({ kind: "saved", at: new Date(result.savedAt) });
      if (dirty.current) schedule(DEBOUNCE_MS);
      return;
    }
    if (result.reason === "invalid") {
      setState({ kind: "invalid" });
      return;
    }
    setState({ kind: navigator.onLine ? "failed" : "offline" });
    const delay = retryDelay.current;
    retryDelay.current = Math.min(delay * 2, MAX_RETRY_MS);
    schedule(delay);
  }, [isValid, save, storageKey, schedule]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  // Setiap perubahan: catat ke localStorage lalu jadwalkan simpan.
  useEffect(() => {
    latest.current = value;
    if (first.current) {
      first.current = false;
      return;
    }
    dirty.current = true;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ at: Date.now(), value }));
    } catch {}
    schedule(DEBOUNCE_MS);
  }, [value, storageKey, schedule]);

  useEffect(() => {
    const online = () => void flush();
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("online", online);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("beforeunload", beforeUnload);
      clearTimeout(timer.current);
    };
  }, [flush]);

  /** Masih ada perubahan yang belum sampai server. */
  const hasUnsaved = useCallback(() => dirty.current, []);

  return { state, flush, hasUnsaved };
}

/** Draf cadangan di perangkat yang lebih baru dari versi server, kalau ada. */
export function readLocalDraft<T>(storageKey: string, serverSavedAt: Date): T | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; value: T };
    return parsed.at > serverSavedAt.getTime() ? parsed.value : null;
  } catch {
    return null;
  }
}
