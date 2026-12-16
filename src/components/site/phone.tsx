/**
 * Bingkai HP berisi portofolio contoh (iframe ke /contoh/...), supaya breakpoint template
 * mengikuti lebar layar HP, bukan lebar jendela landing. Isi bergulir pelan dan berhenti saat di-hover.
 */
const SCREEN_W = 390;
const SCALE = 0.625;

export function PhonePreview({ src, title, className = "" }: { src: string; title: string; className?: string }) {
  const screenH = 520;
  const contentH = 1500;
  return (
    <div
      className={`layar-wadah w-[260px] rounded-[36px] border border-latar/20 bg-tinta-2 p-2 ${className}`}
      style={{ "--geser-layar": `${screenH - contentH}px` } as React.CSSProperties}
    >
      <div className="relative overflow-hidden rounded-[28px] bg-latar [contain:strict]" style={{ height: screenH }}>
        <div className="layar-gulir" style={{ height: contentH }}>
          <iframe
            src={src}
            title={title}
            loading="lazy"
            tabIndex={-1}
            scrolling="no"
            className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
            style={{ width: SCREEN_W, height: contentH / SCALE, transform: `scale(${SCALE})` }}
          />
        </div>
      </div>
    </div>
  );
}
