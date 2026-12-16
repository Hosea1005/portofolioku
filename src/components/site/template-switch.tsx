"use client";

import { useState } from "react";

type Option = { slug: string; name: string; src: string };

/**
 * Demo ganti template di landing: isi yang sama, tampilan berganti dengan pudar silang 250 ms
 * (arah desain: Ganti template di editor). Semua iframe tetap dimuat supaya peralihan instan.
 */
export function TemplateSwitch({ options, url, pickLabel }: { options: Option[]; url: string; pickLabel: string }) {
  const [active, setActive] = useState(options[0]?.slug);
  return (
    <div>
      <div role="radiogroup" aria-label={pickLabel} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.slug === active;
          return (
            <button
              key={o.slug}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setActive(o.slug)}
              className={`h-10 rounded-tombol border px-4 font-mono text-xs transition-colors duration-150 ${
                on ? "border-tinta bg-tinta text-latar" : "border-garis hover:border-tinta"
              }`}
            >
              {o.name.toLowerCase()}
            </button>
          );
        })}
      </div>
      <div className="mt-5 overflow-hidden rounded-kartu border border-garis bg-latar-2">
        <div className="flex items-center border-b border-garis px-4 py-3">
          <span className="font-mono text-xs text-abu">{url}</span>
        </div>
        <div className="relative h-[460px] md:h-[560px]">
          {options.map((o) => (
            <iframe
              key={o.slug}
              src={o.src}
              title={o.name}
              loading="lazy"
              tabIndex={-1}
              aria-hidden={o.slug !== active}
              className={`absolute inset-0 h-full w-full border-0 bg-latar transition-opacity duration-[250ms] ${
                o.slug === active ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
