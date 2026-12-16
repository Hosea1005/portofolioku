/**
 * Grafik panel admin, dirender di server tanpa library. Hitam di atas putih, abu untuk pembanding.
 * Setiap grafik punya tabel tersembunyi untuk pembaca layar.
 */

export type Point = { label: string; value: number; hint: string };

/** Kolom harian dengan garis bantu dan label nilai tertinggi. */
export function ColumnChart({ points, caption, maxLabel, height = 180 }: { points: Point[]; caption: string; maxLabel: (n: number) => string; height?: number }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const last = points.at(-1);
  return (
    <figure>
      <div className="relative" style={{ height }}>
        <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-right font-mono text-[10px] text-abu">{i === 0 ? maxLabel(max) : i === 3 ? "0" : ""}</span>
              <span className="h-px flex-1 bg-garis" />
            </div>
          ))}
        </div>
        <div aria-hidden className="absolute inset-y-0 left-16 right-0 flex items-end gap-[3px]">
          {points.map((p) => (
            <div key={p.label} title={p.hint} className="group relative flex h-full flex-1 items-end">
              <div
                className={`w-full rounded-t-[2px] transition-colors duration-150 ${p.value ? "bg-tinta group-hover:bg-abu" : "bg-garis"}`}
                style={{ height: `${p.value ? Math.max(3, (p.value / max) * 100) : 1.5}%` }}
              />
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-2 flex justify-between pl-16 font-mono text-[11px] text-abu">
        <span>{points[0]?.label}</span>
        <span>{last?.label}</span>
      </figcaption>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td>{p.hint}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

const TONES = ["var(--status-aktif)", "var(--status-habis)", "var(--status-tenggang)"];

/** Donat komposisi. Warna dari token status lisensi. */
export function Donut({ parts, total, totalLabel }: { parts: { label: string; value: number }[]; total: number; totalLabel: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative size-[140px] shrink-0">
      <svg viewBox="0 0 140 140" className="size-full -rotate-90" role="img" aria-label={`${totalLabel}: ${total}`}>
        <circle cx="70" cy="70" r={r} fill="none" stroke="var(--latar-2)" strokeWidth="16" />
        {total
          ? parts.map((p, i) => {
              const len = (p.value / total) * c;
              const el = (
                <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={TONES[i]} strokeWidth="16" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />
              );
              offset += len;
              return el;
            })
          : null}
      </svg>
        <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-serif text-[34px] leading-none">{total}</span>
          <span className="mt-1 font-mono text-[10px] text-abu">{totalLabel}</span>
        </div>
      </div>
      <ul className="grid gap-2 text-[14px]">
        {parts.map((p, i) => (
          <li key={p.label} className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-[2px] border border-garis" style={{ background: TONES[i] }} />
            <span>{p.label}</span>
            <span className="ml-auto pl-4 font-mono text-xs tabular-nums">{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Bar horizontal untuk funnel: lebar relatif terhadap angka pertama. */
export function FunnelBars({ steps }: { steps: { label: string; value: number; note?: string }[] }) {
  const base = Math.max(1, steps[0]?.value ?? 1);
  return (
    <ol className="grid gap-4">
      {steps.map((s, i) => (
        <li key={s.label}>
          <div className="flex items-baseline justify-between gap-3 text-[14px]">
            <span>{s.label}</span>
            <span className="font-mono text-xs tabular-nums">
              {s.value}
              {s.note ? <span className="text-abu"> · {s.note}</span> : null}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-latar-2">
            <div className={`h-2 rounded-full ${i === 0 ? "bg-tinta" : i === 1 ? "bg-tinta-2" : "bg-abu"}`} style={{ width: `${Math.max(s.value ? 2 : 0, (s.value / base) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
