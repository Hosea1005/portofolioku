"use client";

import { useEffect, useRef, useState } from "react";

export type BarPoint = { label: string; value: number; display: string; sub?: string };

/**
 * Grafik batang harian yang bisa disorot. Batang tumbuh sekali saat terlihat (mati kalau
 * reduced motion). Hover atau fokus keyboard menampilkan nilai di atas grafik.
 * Kalau semua nol, tampil pesan kosong, bukan sumbu palsu.
 */
export function BarChart({ points, caption, emptyText, height = 200, maxLabel, total }: { points: BarPoint[]; caption: string; emptyText: string; height?: number; maxLabel: string; total: string }) {
  const [grown, setGrown] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const max = Math.max(...points.map((p) => p.value));
  const empty = max <= 0;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      requestAnimationFrame(() => setGrown(true));
      return;
    }
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      requestAnimationFrame(() => setGrown(true));
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const shown = active ?? points.length - 1;
  const focus = points[shown];

  return (
    <figure ref={ref}>
      <div className={`mb-4 flex min-h-[44px] items-end justify-between gap-4 ${empty ? "hidden" : ""}`}>
        <div aria-live="polite">
          <p className="font-serif text-[30px] leading-none tabular-nums">{empty ? "–" : focus?.display}</p>
          <p className="mt-1 text-[13px] text-abu">
            {focus?.label}
            {focus?.sub ? ` · ${focus.sub}` : ""}
          </p>
        </div>
        {!empty ? <p className="rounded-full bg-latar-2 px-2.5 py-0.5 text-[12px] text-abu">{total}</p> : null}
      </div>

      <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
        <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`h-px w-full ${i === 3 ? "bg-garis" : "bg-latar-2"}`} />
          ))}
        </div>
        {!empty ? (
          <span aria-hidden className="absolute -top-2 right-0 bg-latar pl-2 font-mono text-[10px] text-abu">{maxLabel}</span>
        ) : null}
        {empty ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="max-w-[34ch] text-center text-[14px] text-abu">{emptyText}</p>
          </div>
        ) : (
          <div className="absolute inset-0 flex items-end gap-[3px]">
            {points.map((p, i) => {
              const h = p.value ? Math.max(4, (p.value / max) * 100) : 1.5;
              const on = active === i;
              return (
                <button
                  key={p.label + i}
                  type="button"
                  aria-label={`${p.label}: ${p.display}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="group relative flex h-full flex-1 items-end rounded-t-[3px] focus:outline-none"
                >
                  <span
                    className={`block w-full rounded-t-[3px] transition-[height,background-color,opacity] duration-[700ms,150ms,150ms] ease-[var(--ease-reveal)] ${
                      p.value ? (on ? "bg-tinta" : active === null ? "bg-tinta" : "bg-tinta/25") : "bg-garis"
                    } group-focus-visible:ring-2 group-focus-visible:ring-tinta group-focus-visible:ring-offset-2`}
                    style={{ height: grown ? `${h}%` : "0%", transitionDelay: grown ? `${i * 14}ms, 0ms, 0ms` : "0ms" }}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
      <figcaption className="mt-2 flex justify-between font-mono text-[11px] text-abu">
        <span>{points[0]?.label}</span>
        <span className="sr-only">{caption}</span>
        <span>{points.at(-1)?.label}</span>
      </figcaption>
    </figure>
  );
}

/** Garis kecil di kartu angka: tren 30 hari tanpa sumbu. */
export function Sparkline({ values, dark = false }: { values: number[]; dark?: boolean }) {
  const max = Math.max(1, ...values);
  const w = 120;
  const h = 32;
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(" ");
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="h-8 w-[120px]" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={dark ? "var(--latar)" : "var(--tinta)"} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity={values.some((v) => v > 0) ? 1 : 0.3} />
    </svg>
  );
}
