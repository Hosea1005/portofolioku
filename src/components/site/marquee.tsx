import { tList } from "@/lib/i18n";

/** Pita profesi bergerak, serif 64 px. Salinan kedua disembunyikan dari pembaca layar. */
export function ProfessionMarquee() {
  const items = tList("landing.professions");
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {items.map((item) => (
        <li key={item} className="flex items-center whitespace-nowrap font-serif text-[40px] leading-none md:text-[64px]">
          <span className="px-6 md:px-10">{item}</span>
          <span aria-hidden className="font-mono text-sm text-abu">/</span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="pita-wadah overflow-hidden border-y border-latar/15 py-6 md:py-8">
      <div className="pita">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
