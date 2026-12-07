import { ART, type ArtName } from "./art-svgs";

/** Animated SVG illustration from anim.py. `size` rescales the first <svg> keeping its aspect ratio. */
export function Art({ name, size, className, style }: { name: ArtName; size?: number; className?: string; style?: React.CSSProperties }) {
  let html: string = ART[name];
  if (size) {
    html = html.replace(/<svg([^>]*?) width="([\d.]+)" height="([\d.]+)"/, (_m, pre: string, w: string, h: string) => {
      const ratio = Number(h) / Number(w);
      return `<svg${pre} width="${size}" height="${Math.round(size * ratio)}"`;
    });
  }
  return <span className={className} style={{ display: "inline-flex", ...style }} aria-hidden dangerouslySetInnerHTML={{ __html: html }} />;
}

const PIECES: [number, number, number, string, string, number][] = [
  [10, 18, 12, "3px", "#FF9500", 20], [82, 14, 10, "50%", "#AF52DE", 0], [22, 72, 9, "50%", "#007AFF", 0],
  [88, 64, 13, "3px", "#0B8A6F", 40], [64, 8, 8, "50%", "#FF3B30", 0], [36, 10, 8, "2px", "#34C759", 60],
  [70, 84, 10, "2px", "#FFD60A", 15], [6, 48, 7, "50%", "#AF52DE", 0], [50, 4, 9, "2px", "#FF9500", 30],
  [94, 40, 8, "50%", "#FFD60A", 0],
];

/** Absolutely positioned confetti; each piece falls in and rests where it is drawn. */
export function Confetti() {
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {PIECES.map(([x, y, s, r, c, a], i) => (
        <i key={i} className="a-fall" style={{ position: "absolute", left: `${x}%`, top: `${y}%`, width: s, height: s, borderRadius: r, background: c, transform: `rotate(${a}deg)`, animationDelay: `${(i * 0.07).toFixed(2)}s` }} />
      ))}
    </div>
  );
}

/** App logo: rounded square, serif “ glyph, accent dot (kit.py logo_mark). */
export function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <div style={{ width: size, height: size, borderRadius: Math.floor(size * 0.26), background: "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-mark.png" alt="Bidyava logo" width={Math.round(size * 0.8)} height={Math.round(size * 0.8)} />
    </div>
  );
}

export type Level = "EASY" | "MEDIUM" | "HARD" | "AUTO";
const LV: Record<Level, [string, number]> = { EASY: ["easy", 1], MEDIUM: ["medium", 2], HARD: ["hard", 3], AUTO: ["medium", 2] };

/** 3-bar level chip (kit.py lvlchip). */
export function LvlChip({ level, label }: { level: Level; label: string }) {
  const [cls, n] = LV[level];
  return (
    <span className={`lvlchip ${cls}`}>
      <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden>
        {[0, 1, 2].map((i) => (
          <rect key={i} x={i * 5} y={10 - (i + 1) * 3} width="3" height={(i + 1) * 3 + 1} rx="1" fill="currentColor" opacity={i < n ? 1 : 0.25} />
        ))}
      </svg>
      {label}
    </span>
  );
}

export function Meter({ level }: { level: Level }) {
  const n = LV[level][1];
  return <div className="meter">{[0, 1, 2].map((i) => <i key={i} className={i < n ? "f" : ""} />)}</div>;
}

/** Conic progress ring (`.pring`). */
export function Ring({ pct, size = 72, color = "var(--brand)", children }: { pct: number; size?: number; color?: string; children?: React.ReactNode }) {
  return (
    <div className="pring" style={{ ["--p" as string]: Math.max(0, Math.min(100, pct)), ["--size" as string]: `${size}px`, ["--c" as string]: color }}>
      <div>{children}</div>
    </div>
  );
}

export function Progress({ pct, className = "" }: { pct: number; className?: string }) {
  return <div className={`progress ${className}`}><i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, transition: "width .4s var(--ease)" }} /></div>;
}
