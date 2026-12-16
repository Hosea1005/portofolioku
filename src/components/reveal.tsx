"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Tag = "div" | "h2" | "h3" | "p" | "li" | "section" | "header";

/**
 * Reveal saat gulir (arah desain: Motion). Naik 16 px + clip-path, 600 ms, sekali saja.
 * Elemen yang sudah terlihat saat halaman dibuka tidak disembunyikan, jadi tidak ada kedip.
 * Tanpa JS atau dengan prefers-reduced-motion, isi langsung tampil.
 */
export function Reveal({
  as = "div",
  delay = 0,
  className,
  children,
}: {
  as?: Tag;
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    el.dataset.reveal = "menunggu";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        el.dataset.reveal = "tampil";
        observer.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const Tag = as as "div";
  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      className={className}
      style={delay ? ({ "--reveal-delay": `${delay}ms` } as React.CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
