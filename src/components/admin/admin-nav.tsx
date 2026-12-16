"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavGroup = { label: string; items: { href: string; label: string; badge?: number }[] };

function isActive(path: string, href: string) {
  return href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
}

/** Sidebar panel admin (gelap). Item yang tidak boleh dibuka peran ini tidak dikirim dari server. */
export function AdminNav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-2 overflow-x-auto [scrollbar-width:none] md:mx-0 md:overflow-visible">
      <div className="flex gap-1 whitespace-nowrap px-2 md:flex-col md:gap-6 md:px-0">
        {groups.map((g) => (
          <div key={g.label} className="contents md:block">
            <p className="hidden px-3 font-mono text-[11px] text-abu md:block">{g.label}</p>
            <ul className="contents md:mt-2 md:grid md:gap-0.5">
              {g.items.map((item) => {
                const active = isActive(path, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center justify-between gap-3 rounded-tombol px-3 py-2 text-[14px] transition-colors duration-150 ${
                        active ? "bg-latar text-tinta" : "text-abu hover:bg-tinta-2 hover:text-latar"
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.badge ? (
                        <span className={`rounded-full px-1.5 font-mono text-[11px] ${active ? "bg-tinta text-latar" : "bg-latar text-tinta"}`}>{item.badge}</span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

/** Bilah atas: jejak halaman. Kartu putih membungkus isi halaman, kecuali ringkasan yang punya kartunya sendiri. */
export function AdminFrame({ titles, children }: { titles: Record<string, string>; children: React.ReactNode }) {
  const path = usePathname();
  const section = Object.keys(titles)
    .filter((href) => isActive(path, href))
    .sort((a, b) => b.length - a.length)[0];
  const dashboard = path === "/admin";
  return (
    <>
      <div className="flex items-center justify-between gap-4 border-b border-garis bg-latar px-5 py-3 md:px-10">
        <p className="font-mono text-xs text-abu">
          admin <span aria-hidden>/</span> <span className="text-tinta">{section ? titles[section] : ""}</span>
        </p>
      </div>
      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 md:px-10 md:py-8">
        {dashboard ? children : <div className="rounded-kartu border border-garis bg-latar p-5 md:p-8">{children}</div>}
      </div>
    </>
  );
}
