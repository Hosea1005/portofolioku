"use client";

import Link from "next/link";
import { useState } from "react";

export type StoreItem = {
  slug: string;
  name: string;
  description: string;
  professions: string[];
  professionLabels: string[];
  priceLabel: string;
  previewSrc: string;
  previewTitle: string;
  /** Aksi di bawah kartu, mis. "Beli" ke checkout. */
  action?: { href: string; label: string };
};

type Filter = { key: string; label: string };

/** Toko di landing: tab profesi mono di atas, grid 3 kolom (1 kolom di HP). */
export function StoreGrid({
  items,
  filters,
  allLabel,
  emptyLabel,
}: {
  items: StoreItem[];
  filters: Filter[];
  allLabel: string;
  emptyLabel: string;
}) {
  const [filter, setFilter] = useState("semua");
  const shown = filter === "semua" ? items : items.filter((i) => i.professions.includes(filter));
  const tabs = [{ key: "semua", label: allLabel }, ...filters];

  return (
    <div>
      <div className="-mx-5 overflow-x-auto px-5">
        <ul className="flex gap-1 whitespace-nowrap font-mono text-xs">
          {tabs.map((tab) => (
            <li key={tab.key}>
              <button
                type="button"
                aria-pressed={filter === tab.key}
                onClick={() => setFilter(tab.key)}
                className={`h-10 rounded-tombol px-3 transition-colors duration-150 ${
                  filter === tab.key ? "bg-tinta text-latar" : "text-abu hover:text-tinta"
                }`}
              >
                {tab.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {shown.length === 0 ? (
        <p className="mt-10 max-w-[52ch] text-abu">{emptyLabel}</p>
      ) : (
        <ul className="mt-8 grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((item) => (
            <li key={item.slug} className="group">
              <Link href={item.previewSrc} aria-label={item.previewTitle} className="block">
                <div className="relative aspect-[4/5] overflow-hidden rounded-kartu bg-latar-2">
                  <iframe
                    src={item.previewSrc}
                    title={item.name}
                    loading="lazy"
                    tabIndex={-1}
                    scrolling="no"
                    aria-hidden
                    className="pointer-events-none absolute left-0 top-0 h-[200%] w-full origin-top border-0 transition-transform duration-500 ease-[var(--ease-reveal)] group-hover:-translate-y-1/4"
                  />
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <h3 className="text-xl font-medium">{item.name}</h3>
                  <span className="font-mono text-xs">{item.priceLabel}</span>
                </div>
                <p className="mt-1 font-mono text-xs text-abu">{item.professionLabels.join(" · ")}</p>
                <p className="mt-2 max-w-[44ch] text-[15px] text-abu">{item.description}</p>
              </Link>
              {item.action ? (
                <Link href={item.action.href} className="mt-4 inline-flex items-center gap-2 text-[15px] font-medium underline-offset-4 hover:underline">
                  {item.action.label} <span aria-hidden className="panah">→</span>
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
