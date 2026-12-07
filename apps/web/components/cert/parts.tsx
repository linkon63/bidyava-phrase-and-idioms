/* SVG parts of the certificate, ported from design/src/cert.py (guilloche, seal, QR, signature). */
import QRCode from "qrcode";
import { useId } from "react";

export const GOLD = "linear-gradient(100deg,#B8892B 0%,#F3D98B 28%,#C9992F 52%,#FBE7A6 74%,#B07F22 100%)";
export const SERIF = "var(--f-playfair), 'Bodoni 72', Didot, Georgia, serif";
export const SCRIPT = "var(--f-vibes), 'Snell Roundhand', 'Apple Chancery', cursive";
export const SANS = "var(--f-inter), 'Avenir Next', Helvetica, sans-serif";

const gCache = new Map<string, string[]>();
function guillochePaths(cx: number, cy: number, R: number, loops: number): string[] {
  const key = `${cx}|${cy}|${R}|${loops}`;
  const hit = gCache.get(key);
  if (hit) return hit;
  const out: string[] = [];
  const sets: [number, number][] = [[R * 0.26, R * 0.62], [R * 0.22, R * 0.5], [R * 0.3, R * 0.74], [R * 0.18, R * 0.4]];
  sets.forEach(([r, d], k) => {
    const Rr = R * (1 - k * 0.08);
    const pts: string[] = [];
    for (let i = 0; i <= 1440; i++) {
      const t = ((i * Math.PI) / 180) * loops;
      const x = cx + (Rr - r) * Math.cos(t) + d * Math.cos(((Rr - r) / r) * t);
      const y = cy + (Rr - r) * Math.sin(t) - d * Math.sin(((Rr - r) / r) * t);
      pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    out.push("M" + pts.join(" L"));
  });
  gCache.set(key, out);
  return out;
}

/** Banknote-style rosette (hypotrochoids as thin lines). */
export function Guilloche({ w, h, color = "#E9C46A", opacity = 0.28, cx, cy, R = 260, loops = 7 }: {
  w: number; h: number; color?: string; opacity?: number; cx?: number; cy?: number; R?: number; loops?: number;
}) {
  const paths = guillochePaths(cx ?? w / 2, cy ?? h / 2, R, loops);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", inset: 0, opacity }} aria-hidden>
      {paths.map((d, i) => <path key={i} d={d} fill="none" stroke={color} strokeWidth={0.7} />)}
    </svg>
  );
}

/** Gold rosette with ribbon tails and a check — the "verified" mark. */
export function Seal({ size = 180, ribbons = true }: { size?: number; ribbons?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const g = `sg${uid}a`, g2 = `sg${uid}b`, p = `sp${uid}`;
  const pts: string[] = [];
  for (let i = 0; i < 48; i++) {
    const a = ((i * 7.5 - 90) * Math.PI) / 180;
    const r = i % 2 === 0 ? 86 : 78;
    pts.push(`${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`);
  }
  const angles: number[] = [];
  for (let a = 110; a < 250; a += 18) angles.push(a);
  for (let a = -70; a < 70; a += 18) angles.push(a);
  const h = ribbons ? 250 : 200;
  return (
    <svg width={size} height={Math.round((size * h) / 200)} viewBox={`0 0 200 ${h}`} aria-hidden>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FBE7A6" /><stop offset=".45" stopColor="#E2B54A" /><stop offset=".7" stopColor="#F6D77E" /><stop offset="1" stopColor="#A87A1E" />
        </linearGradient>
        <linearGradient id={g2} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <path id={p} d="M100 100m-61 0a61 61 0 1 1 122 0a61 61 0 1 1 -122 0" />
      </defs>
      {ribbons && (
        <>
          <path d="M62 150 40 232 64 218 78 240 96 160z" fill="#0B6B57" />
          <path d="M138 150 160 232 136 218 122 240 104 160z" fill="#0B6B57" />
          <path d="M62 150 40 232 64 218 78 240 96 160z" fill={`url(#${g2})`} opacity=".35" />
        </>
      )}
      <polygon points={pts.join(" ")} fill={`url(#${g})`} />
      <circle cx="100" cy="100" r="72" fill="none" stroke="#9C7219" strokeWidth="1.2" opacity=".6" />
      <circle cx="100" cy="100" r="68" fill={`url(#${g})`} stroke="#FFF3C4" strokeWidth="1.5" />
      <text fontFamily="Avenir Next,Helvetica,sans-serif" fontSize="10.5" fontWeight="700" letterSpacing="2.6" fill="#7A5712">
        <textPath href={`#${p}`} startOffset="0">VERIFIED · BIDYAVA IDIOMS · VERIFIED · BIDYAVA IDIOMS ·</textPath>
      </text>
      <circle cx="100" cy="100" r="44" fill="#0B6B57" />
      <circle cx="100" cy="100" r="44" fill="none" stroke="#F3D98B" strokeWidth="2" />
      {angles.map((a) => {
        const x = 100 + 50 * Math.cos((a * Math.PI) / 180), y = 100 + 50 * Math.sin((a * Math.PI) / 180);
        return <ellipse key={a} cx={x.toFixed(1)} cy={y.toFixed(1)} rx="7" ry="3.2" transform={`rotate(${a + 90 + (a > 90 ? 25 : -25)} ${x.toFixed(1)} ${y.toFixed(1)})`} fill="#8A6417" opacity=".55" />;
      })}
      <path d="M80 101l13 13 27-29" fill="none" stroke="#FBE7A6" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Real QR code of `text` with rounded modules and the cert finder style. */
export function Qr({ text, size = 110, fg = "#0B3D33" }: { text: string; size?: number; fg?: string }) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const m = size / n;
  const data = qr.modules.data;
  const inFinder = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const cells: string[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (inFinder(x, y) || !data[y * n + x]) continue;
    cells.push(`M${(x * m).toFixed(2)} ${(y * m).toFixed(2)}h${m.toFixed(2)}v${m.toFixed(2)}h-${m.toFixed(2)}z`);
  }
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x * m} y={y * m} width={7 * m} height={7 * m} rx={m * 1.2} fill={fg} />
      <rect x={(x + 1) * m} y={(y + 1) * m} width={5 * m} height={5 * m} rx={m * 0.8} fill="#fff" />
      <rect x={(x + 2) * m} y={(y + 2) * m} width={3 * m} height={3 * m} rx={m * 0.6} fill={fg} />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={`QR code for ${text}`}>
      {finder(0, 0)}{finder(n - 7, 0)}{finder(0, n - 7)}
      <path d={cells.join("")} fill={fg} />
    </svg>
  );
}

export function Signature({ w = 200, color = "#0B3D33" }: { w?: number; color?: string }) {
  return (
    <svg width={w} height={Math.round(w * 0.32)} viewBox="0 0 200 64" aria-hidden>
      <path className="a-draw" style={{ ["--len" as string]: 520 }}
        d="M6 46c10-6 18-30 24-30s-4 34 2 34 14-26 20-26-2 22 4 22 10-14 16-14 2 12 8 12 12-18 20-18-6 26 2 26 16-22 24-22 0 18 8 18 18-12 30-14c10-2 22 2 30-2"
        fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
