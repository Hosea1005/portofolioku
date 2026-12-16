"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Navigasi panel admin. Item yang tidak boleh dibuka peran ini tidak dikirim dari server. */
export function AdminNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1 whitespace-nowrap font-mono text-xs md:flex-col md:gap-0">
        {items.map((item) => {
          const active = item.href === "/admin" ? path === "/admin" : path.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-tombol px-3 py-2 transition-colors duration-150 ${active ? "bg-tinta text-latar" : "text-abu hover:text-tinta"}`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
