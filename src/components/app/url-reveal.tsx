/**
 * Satu-satunya momen perayaan (arah desain: Motion): URL muncul per huruf setelah terbit.
 * Murni CSS; saat prefers-reduced-motion semua huruf langsung tampil.
 */
export function UrlReveal({ text, className }: { text: string; className?: string }) {
  return (
    <span className={className} aria-label={text}>
      {Array.from(text).map((ch, i) => (
        <span key={i} aria-hidden className="huruf-muncul" style={{ "--urutan": i } as React.CSSProperties}>
          {ch}
        </span>
      ))}
    </span>
  );
}
