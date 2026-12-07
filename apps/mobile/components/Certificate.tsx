/**
 * Certificate artwork, ported from design/src/cert.py: a 1123×794 landscape certificate and the
 * 1200×630 social card. Pure react-native-svg so it renders the same on iOS, Android and web.
 * The QR is a real code of `verifyUrl`.
 */
import qrcode from "qrcode-generator";
import { memo, useMemo } from "react";
import Svg, { Circle, Defs, Ellipse, G, Image as SvgImage, LinearGradient, Path, Polygon, Rect, Stop, Text as T, TextPath, TSpan } from "react-native-svg";
import { BN_FAMILY, isBn, SCRIPT, SERIF } from "../lib/fonts";
import type { CertificateResponse } from "../lib/api/types";

const SANS = "Inter_400Regular";
const SANS6 = "Inter_600SemiBold";
const SANS7 = "Inter_700Bold";
const MONO = "Menlo, Courier New, monospace";

export type CertData = Pick<CertificateResponse, "holderName" | "missionTitle" | "shareTrack" | "stats" | "issuedAt" | "code" | "verifyUrl">;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const certDate = (iso: string | null | undefined) => {
  const d = new Date(iso ?? "");
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

/** fill missing fields so a half-filled certificate still draws (stats, names) */
function norm(c: CertData): CertData {
  const st = c.stats ?? ({} as CertData["stats"]);
  return {
    ...c,
    holderName: c.holderName || "—",
    missionTitle: c.missionTitle || "",
    code: c.code || "",
    verifyUrl: c.verifyUrl || "",
    stats: { ...st, items: st.items ?? 0, accuracy: Math.round(st.accuracy ?? 0), daysDone: st.daysDone ?? 0, daysTotal: st.daysTotal ?? 0 },
  };
}
/** Great Vibes has no Bangla glyphs: a Bangla holder name is drawn in Noto Sans Bengali */
const nameFont = (name: string) => (isBn(name) ? BN_FAMILY + "600SemiBold" : SCRIPT);
const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const trackLabel = (c: CertData) => {
  const t = c.shareTrack === "EN" ? "English track" : c.shareTrack === "BN" ? "Bangla track" : "Mixed track";
  return c.stats.difficulty ? `${t} · ${cap(c.stats.difficulty)}` : t;
};
const unit = (c: CertData) => (c.shareTrack === "EN" ? "English idioms" : c.shareTrack === "BN" ? "Bangla idioms" : "idioms");
const shortUrl = (u: string) => (u ?? "").replace(/^https?:\/\//, "");

/** rough width estimate so long names / titles shrink instead of overflowing */
const fit = (text: string, size: number, perChar: number, max: number) => Math.min(size, max / Math.max(1, text.length * perChar));

// ---------------------------------------------------------------------------------------------
// pieces
// ---------------------------------------------------------------------------------------------

function guillochePaths(cx: number, cy: number, R: number) {
  const out: string[] = [];
  [
    [0.26, 0.62],
    [0.22, 0.5],
    [0.3, 0.74],
    [0.18, 0.4],
  ].forEach(([rf, df], k) => {
    const Rr = R * (1 - k * 0.08);
    const r = R * rf;
    const d = R * df;
    const pts: string[] = [];
    for (let i = 0; i <= 1440; i += 2) {
      const t = (i * Math.PI) / 180 * 7 / 4 * 4;
      const x = cx + (Rr - r) * Math.cos(t) + d * Math.cos(((Rr - r) / r) * t);
      const y = cy + (Rr - r) * Math.sin(t) - d * Math.sin(((Rr - r) / r) * t);
      pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    out.push("M" + pts.join(" L"));
  });
  return out;
}

const Guilloche = memo(function Guilloche({ cx, cy, R, color, opacity }: { cx: number; cy: number; R: number; color: string; opacity: number }) {
  const paths = useMemo(() => guillochePaths(cx, cy, R), [cx, cy, R]);
  return (
    <G opacity={opacity}>
      {paths.map((d, i) => (
        <Path key={i} d={d} fill="none" stroke={color} strokeWidth={0.7} />
      ))}
    </G>
  );
});

function QR({ url, x, y, size, fg = "#0B3D33" }: { url: string; x: number; y: number; size: number; fg?: string }) {
  const d = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(url);
    q.make();
    const n = q.getModuleCount();
    const m = size / n;
    let p = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${(c * m).toFixed(2)} ${(r * m).toFixed(2)}h${m.toFixed(2)}v${m.toFixed(2)}h-${m.toFixed(2)}z`;
    return p;
  }, [url, size]);
  return (
    <G transform={`translate(${x} ${y})`}>
      <Path d={d} fill={fg} />
    </G>
  );
}

const SEAL_PTS = Array.from({ length: 48 }, (_, i) => {
  const a = ((i * 7.5 - 90) * Math.PI) / 180;
  const r = i % 2 === 0 ? 86 : 78;
  return `${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");
const LEAVES = [...range(110, 250, 18), ...range(-70, 70, 18)].map((a) => {
  const cx = 100 + 50 * Math.cos((a * Math.PI) / 180);
  const cy = 100 + 50 * Math.sin((a * Math.PI) / 180);
  return { cx, cy, rot: a + 90 + (a > 90 ? 25 : -25) };
});
function range(a: number, b: number, s: number) {
  const o: number[] = [];
  for (let i = a; i < b; i += s) o.push(i);
  return o;
}

/** gold rosette with ribbon tails, in a 200×250 box; place with `transform` */
export function SealMark({ id, transform, ribbons = true }: { id: string; transform?: string; ribbons?: boolean }) {
  return (
    <G transform={transform}>
      <Defs>
        <LinearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FBE7A6" />
          <Stop offset="0.45" stopColor="#E2B54A" />
          <Stop offset="0.7" stopColor="#F6D77E" />
          <Stop offset="1" stopColor="#A87A1E" />
        </LinearGradient>
        <LinearGradient id={`${id}w`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0" />
        </LinearGradient>
        <Path id={`${id}p`} d="M100 100m-61 0a61 61 0 1 1 122 0a61 61 0 1 1 -122 0" />
      </Defs>
      {ribbons ? (
        <>
          <Path d="M62 150 40 232 64 218 78 240 96 160z" fill="#0B6B57" />
          <Path d="M138 150 160 232 136 218 122 240 104 160z" fill="#0B6B57" />
          <Path d="M62 150 40 232 64 218 78 240 96 160z" fill={`url(#${id}w)`} opacity={0.35} />
        </>
      ) : null}
      <Polygon points={SEAL_PTS} fill={`url(#${id}g)`} />
      <Circle cx="100" cy="100" r="72" fill="none" stroke="#9C7219" strokeWidth={1.2} opacity={0.6} />
      <Circle cx="100" cy="100" r="68" fill={`url(#${id}g)`} stroke="#FFF3C4" strokeWidth={1.5} />
      <T fontFamily={SANS7} fontSize={10.5} letterSpacing={2.6} fill="#7A5712">
        <TextPath href={`#${id}p`} startOffset="0">
          VERIFIED · BIDYAVA IDIOMS · VERIFIED · BIDYAVA IDIOMS ·
        </TextPath>
      </T>
      <Circle cx="100" cy="100" r="44" fill="#0B6B57" />
      <Circle cx="100" cy="100" r="44" fill="none" stroke="#F3D98B" strokeWidth={2} />
      {LEAVES.map((l, i) => (
        <Ellipse key={i} cx={l.cx} cy={l.cy} rx={7} ry={3.2} transform={`rotate(${l.rot} ${l.cx} ${l.cy})`} fill="#8A6417" opacity={0.55} />
      ))}
      <Path d="M80 101l13 13 27-29" fill="none" stroke="#FBE7A6" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
    </G>
  );
}

/** the Bidyava logo on a rounded white square */
function Logo({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Rect width={size} height={size} rx={size * 0.26} fill="#fff" />
      <SvgImage x={size * 0.1} y={size * 0.1} width={size * 0.8} height={size * 0.8} href={require("../assets/images/logo-mark.png")} />
    </G>
  );
}

const SIGNATURE =
  "M6 46c10-6 18-30 24-30s-4 34 2 34 14-26 20-26-2 22 4 22 10-14 16-14 2 12 8 12 12-18 20-18-6 26 2 26 16-22 24-22 0 18 8 18 18-12 30-14c10-2 22 2 30-2";

function GoldDefs({ id }: { id: string }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
      <Stop offset="0" stopColor="#B8892B" />
      <Stop offset="0.3" stopColor="#F3D98B" />
      <Stop offset="0.55" stopColor="#C9992F" />
      <Stop offset="0.8" stopColor="#FBE7A6" />
      <Stop offset="1" stopColor="#B07F22" />
    </LinearGradient>
  );
}

// ---------------------------------------------------------------------------------------------
// the certificate body (1123×794 user units)
// ---------------------------------------------------------------------------------------------

function CertBody({ c, id }: { c: CertData; id: string }) {
  const x0 = 406;
  const nameSize = fit(c.holderName, 76, 0.42, 640);
  const titleSize = fit(c.missionTitle, 38, 0.56, 645);
  const stats: [string, string][] = [
    [String(c.stats.items), `${unit(c)} learned`.toUpperCase()],
    [`${c.stats.accuracy}%`, c.stats.finalScore != null ? "FINAL EXAM SCORE" : "ACCURACY"],
    [`${c.stats.daysDone}/${c.stats.daysTotal}`, "DAYS COMPLETED"],
  ];
  if (c.stats.finalScore != null && c.stats.finalTotal) stats[1][0] = `${Math.round((c.stats.finalScore / c.stats.finalTotal) * 100)}%`;
  const track = trackLabel(c);
  const pillW = track.length * 7.3 + 24;
  return (
    <G>
      <Defs>
        <GoldDefs id={`${id}gold`} />
        <LinearGradient id={`${id}side`} x1="0.35" y1="0" x2="0.65" y2="1">
          <Stop offset="0" stopColor="#0F6A57" />
          <Stop offset="0.55" stopColor="#0B4F42" />
          <Stop offset="1" stopColor="#073A31" />
        </LinearGradient>
        <LinearGradient id={`${id}glow`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity=".14" />
          <Stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      {/* paper */}
      <Rect width={1123} height={794} fill="#FFFCF4" />
      <Guilloche cx={735} cy={70} R={340} color="#0B6B57" opacity={0.05} />
      <Rect x={346} y={16} width={761} height={762} fill="none" stroke="#E2C477" strokeWidth={1.5} />
      <Rect x={352} y={22} width={749} height={750} fill="none" stroke="#EAD7A0" strokeWidth={0.75} />

      {/* side panel */}
      <Rect width={330} height={794} fill={`url(#${id}side)`} />
      <Guilloche cx={165} cy={360} R={250} color="#F3D98B" opacity={0.22} />
      <Rect width={330} height={480} fill={`url(#${id}glow)`} />
      <Logo x={133} y={64} size={64} />
      <T x={165} y={156} textAnchor="middle" fontFamily={SANS7} fontSize={15} letterSpacing={5.1} fill={`url(#${id}gold)`}>
        BIDYAVA IDIOMS
      </T>
      <SealMark id={`${id}seal`} transform="translate(65 256)" />
      <Rect x={103} y={590} width={124} height={124} rx={16} fill="#fff" stroke="rgba(243,217,139,.6)" strokeWidth={3} />
      <QR url={c.verifyUrl} x={113} y={600} size={104} />
      <T x={165} y={738} textAnchor="middle" fontFamily={SANS6} fontSize={12} letterSpacing={2.2} fill="#F3D98B">
        SCAN TO VERIFY
      </T>

      {/* body */}
      <T x={x0} y={122} fontFamily={SERIF} fontSize={64} letterSpacing={9} fill="#0B3D33">
        CERTIFICATE
      </T>
      <T x={x0 + 2} y={157} fontFamily={SANS6} fontSize={17} letterSpacing={8.5} fill={`url(#${id}gold)`}>
        OF ACHIEVEMENT
      </T>
      <T x={x0} y={217} fontFamily={SANS6} fontSize={13} letterSpacing={4.2} fill="#8E8E93">
        PROUDLY PRESENTED TO
      </T>
      <T x={x0} y={292} fontFamily={nameFont(c.holderName)} fontSize={isBn(c.holderName) ? nameSize * 0.7 : nameSize} fill="#0B3D33">
        {c.holderName}
      </T>
      <Rect x={x0} y={315} width={560} height={2} fill={`url(#${id}gold)`} />
      <T x={x0} y={358} fontFamily={SANS} fontSize={19} fill="#48484A">
        for successfully completing the mission
      </T>
      <T x={x0} y={403} fontFamily={SANS7} fontSize={titleSize} fill="#0B6B57">
        {c.missionTitle}
      </T>
      <Rect x={x0} y={426} width={pillW} height={25} rx={12.5} fill="#E7F4EF" />
      <T x={x0 + 12} y={443} fontFamily={SANS6} fontSize={13} fill="#0B6B57">
        {track}
      </T>
      {stats.map(([v, l], i) => {
        const x = x0 + i * 224.5;
        return (
          <G key={i}>
            <Rect x={x} y={485} width={196} height={2} fill="#E7CF8E" />
            <T x={x} y={529} fontFamily={SERIF} fontSize={34} fill="#0B3D33">
              {v}
            </T>
            <T x={x} y={555} fontFamily={SANS6} fontSize={13} letterSpacing={0.8} fill="#6B6B70">
              {l}
            </T>
          </G>
        );
      })}

      {/* footer */}
      <G transform={`translate(${x0} 660) scale(.95)`}>
        <Path d={SIGNATURE} fill="none" stroke="#0B3D33" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </G>
      <Rect x={x0} y={715} width={175} height={1} fill="#C7C7CC" />
      <T x={x0} y={736} fontFamily={SANS6} fontSize={12.5} fill="#48484A">
        Bidyava: Phrases and Idioms Learning Team
      </T>
      <T x={615} y={703} fontFamily={SERIF} fontSize={17} fill="#0B3D33">
        {certDate(c.issuedAt)}
      </T>
      <Rect x={615} y={715} width={140} height={1} fill="#C7C7CC" />
      <T x={615} y={736} fontFamily={SANS6} fontSize={12.5} fill="#48484A">
        Date of issue
      </T>
      <T x={1051} y={703} textAnchor="end" fontFamily={MONO} fontWeight="700" fontSize={15} letterSpacing={1.5} fill="#0B3D33">
        {c.code}
      </T>
      <Rect x={789} y={715} width={262} height={1} fill="#C7C7CC" />
      <T x={1051} y={736} textAnchor="end" fontFamily={SANS} fontSize={12.5} fill="#6B6B70">
        Verify at{" "}
        <TSpan fontFamily={SANS7} fill="#0B6B57">
          {shortUrl(c.verifyUrl)}
        </TSpan>
      </T>
    </G>
  );
}

/** Landscape certificate scaled to `width`. */
export function Certificate({ data: raw, width, id = "cert" }: { data: CertData; width: number; id?: string }) {
  const data = norm(raw);
  return (
    <Svg width={width} height={(width * 794) / 1123} viewBox="0 0 1123 794">
      <CertBody c={data} id={id} />
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------
// social card (1200×630) — what LinkedIn / Facebook show for the verify link
// ---------------------------------------------------------------------------------------------

export function SocialCard({ data: raw, width, id = "og" }: { data: CertData; width: number; id?: string }) {
  const data = norm(raw);
  const first = data.holderName.split(" ")[0] || data.holderName;
  const nameSize = fit(data.holderName, 64, 0.42, 520);
  const titleSize = fit(data.missionTitle, 46, 0.56, 560);
  const chips = [`${data.stats.items} ${unit(data)}`, `${data.stats.accuracy}% accuracy`, `${data.stats.daysDone}/${data.stats.daysTotal} days`];
  let cx = 64;
  return (
    <Svg width={width} height={(width * 630) / 1200} viewBox="0 0 1200 630">
      <Defs>
        <LinearGradient id={`${id}bg`} x1="0.25" y1="0" x2="0.75" y2="1">
          <Stop offset="0" stopColor="#0F6A57" />
          <Stop offset="0.55" stopColor="#0B4F42" />
          <Stop offset="1" stopColor="#062F28" />
        </LinearGradient>
        <GoldDefs id={`${id}gold`} />
      </Defs>
      <Rect width={1200} height={630} fill={`url(#${id}bg)`} />
      <Guilloche cx={980} cy={320} R={330} color="#F3D98B" opacity={0.16} />
      <G transform="translate(668 150) rotate(-5) scale(.44)">
        <Rect x={-6} y={-6} width={1135} height={806} rx={10} fill="rgba(0,0,0,.25)" />
        <CertBody c={data} id={`${id}c`} />
      </G>
      <SealMark id={`${id}s`} transform="translate(1040 398) scale(.6)" />
      <Logo x={64} y={56} size={48} />
      <T x={128} y={88} fontFamily={SANS7} fontSize={17} letterSpacing={5} fill={`url(#${id}gold)`}>
        BIDYAVA IDIOMS
      </T>
      <Rect x={64} y={150} width={first.length * 11 + 250} height={44} rx={22} fill="rgba(255,255,255,.14)" />
      <T x={86} y={179} fontFamily={SANS6} fontSize={19} fill="#fff">
        {first} earned a new certificate
      </T>
      <T x={64} y={280} fontFamily={nameFont(data.holderName)} fontSize={isBn(data.holderName) ? nameSize * 0.7 : nameSize} fill="#FBE7A6">
        {data.holderName}
      </T>
      <T x={64} y={336} fontFamily={SANS} fontSize={26} fill="rgba(255,255,255,.82)">
        completed the
      </T>
      <T x={64} y={392} fontFamily={SANS7} fontSize={titleSize} fill="#fff">
        {data.missionTitle}
      </T>
      {chips.map((s) => {
        const w = s.length * 10.2 + 32;
        const x = cx;
        cx += w + 12;
        return (
          <G key={s}>
            <Rect x={x} y={430} width={w} height={44} rx={22} fill="rgba(255,255,255,.12)" stroke="rgba(243,217,139,.45)" />
            <T x={x + w / 2} y={458} textAnchor="middle" fontFamily={SANS6} fontSize={18} fill="#fff">
              {s}
            </T>
          </G>
        );
      })}
      <Circle cx={79} cy={552} r={15} fill="#34C759" />
      <Path d="M71 552.5l5 5 9-9.5" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <T x={106} y={559} fontFamily={SANS6} fontSize={19} fill="rgba(255,255,255,.88)">
        Verified · {shortUrl(data.verifyUrl)}
      </T>
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------
// brand logos for share buttons
// ---------------------------------------------------------------------------------------------

export function LinkedInLogo({ size = 24, color = "#fff", bg = "#0A66C2" }: { size?: number; color?: string; bg?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect width={24} height={24} rx={5} fill={color} />
      <Path
        d="M7 9.5h2.6V18H7zM8.3 5.6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM11.2 9.5h2.5v1.2c.4-.7 1.3-1.4 2.7-1.4 2.8 0 3.3 1.8 3.3 4.2V18h-2.6v-4c0-1 0-2.2-1.4-2.2s-1.6 1-1.6 2.1V18h-2.6z"
        fill={bg}
      />
    </Svg>
  );
}

export function FacebookLogo({ size = 24, color = "#fff", bg = "#1877F2" }: { size?: number; color?: string; bg?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={12} fill={color} />
      <Path d="M13.4 24v-8.4h2.8l.4-3.3h-3.2v-2.1c0-.9.3-1.6 1.6-1.6h1.7V5.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.2v3.3H10V24z" fill={bg} />
    </Svg>
  );
}
