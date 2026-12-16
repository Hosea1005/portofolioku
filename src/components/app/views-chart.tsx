"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Batang kunjungan 30 hari (ANL-01). Batang tumbuh sekali saat terlihat; diam kalau reduced motion.
 * Hitam di atas putih, tanpa warna tambahan. Nilai lengkap tersedia untuk pembaca layar lewat tabel tersembunyi.
 */
export function ViewsChart({ data, label, peakLabel }: { data: { day: string; label: string; views: number }[]; label: string; peakLabel: string }) {
  const [grown, setGrown] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...data.map((d) => d.views));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      requestAnimationFrame(() => setGrown(true));
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      requestAnimationFrame(() => setGrown(true));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const last = data.at(-1);
  const first = data[0];

  return (
    <figure ref={ref}>
      <div aria-hidden className="flex h-28 items-end gap-[3px] border-b border-tinta">
        {data.map((d, i) => (
          <div
            key={d.day}
            title={`${d.label}: ${d.views}`}
            className={`flex-1 rounded-t-[2px] transition-[height] duration-[700ms] ease-[var(--ease-reveal)] ${d.views ? "bg-tinta" : "bg-garis"}`}
            style={{ height: grown ? `${d.views ? Math.max(6, (d.views / max) * 100) : 3}%` : "0%", transitionDelay: `${i * 12}ms` }}
          />
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between font-mono text-xs text-abu">
        <span>{first?.label}</span>
        <span>{peakLabel}</span>
        <span>{last?.label}</span>
      </figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <th scope="row">{d.label}</th>
              <td>{d.views}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
