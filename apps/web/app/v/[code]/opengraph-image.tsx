/* S1 — 1200 × 630 og:image for /v/[code] (the card LinkedIn / Facebook show under the post). English only.
   Data: the same verify call as the page (mock store when NEXT_PUBLIC_USE_MOCKS=1, otherwise API_ORIGIN with the crawler's headers). */
import { ImageResponse } from "next/og";
import type { VerifyResponse } from "@phrase/shared/api";
import { verifyOnServer } from "@/lib/api/server";
import { LOGO_DATA_URI } from "./logo-data";

export const alt = "Bidyava: Phrases and Idioms certificate";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Valid = Extract<VerifyResponse, { state: "valid" }>["certificate"];
type Font = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700; style: "normal" };

const fontCache = new Map<string, Promise<ArrayBuffer | null>>();
/** Google Fonts serves TTF to clients without a browser UA (satori can't read woff2). Falls back to the built-in font. */
function gfont(family: string, weight: number): Promise<ArrayBuffer | null> {
  const key = `${family}:${weight}`;
  let p = fontCache.get(key);
  if (!p) {
    p = (async () => {
      try {
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}`, { signal: AbortSignal.timeout(4000) })).text();
        const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
        if (!url) return null;
        return await (await fetch(url, { signal: AbortSignal.timeout(4000) })).arrayBuffer();
      } catch { return null; }
    })();
    fontCache.set(key, p);
  }
  return p;
}

async function fonts(): Promise<Font[]> {
  const want: [string, string, 400 | 600 | 700][] = [["Inter", "Inter", 400], ["Inter", "Inter", 600], ["Inter", "Inter", 700], ["Great Vibes", "Script", 400], ["Playfair Display", "Serif", 400]];
  const got = await Promise.all(want.map(([f, , w]) => gfont(f, w)));
  return got.flatMap((data, i) => (data ? [{ name: want[i][1], data, weight: want[i][2], style: "normal" as const }] : []));
}

const GOLD = "linear-gradient(100deg,#B8892B 0%,#F3D98B 28%,#C9992F 52%,#FBE7A6 74%,#B07F22 100%)";

function Logo({ s }: { s: number }) {
  return (
    <div style={{ width: s, height: s, borderRadius: Math.floor(s * 0.26), background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <img src={LOGO_DATA_URI} width={Math.round(s * 0.8)} height={Math.round(s * 0.8)} alt="" />
    </div>
  );
}

function Seal({ s }: { s: number }) {
  const pts: string[] = [];
  for (let i = 0; i < 48; i++) {
    const a = ((i * 7.5 - 90) * Math.PI) / 180;
    const r = i % 2 === 0 ? 50 : 45;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return (
    <svg width={s} height={s} viewBox="0 0 100 100">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FBE7A6" /><stop offset=".5" stopColor="#D4A73C" /><stop offset="1" stopColor="#9E7120" /></linearGradient></defs>
      <polygon points={pts.join(" ")} fill="url(#g)" />
      <circle cx="50" cy="50" r="36" fill="none" stroke="#FFF4CF" strokeWidth="1.6" />
      <circle cx="50" cy="50" r="31" fill="#0B6B57" />
      <path d="M38 51l8 8 17-18" fill="none" stroke="#FBE7A6" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Simplified certificate (494 × 349, the 0.44 scale of the 1123 × 794 original). */
function MiniCert({ c }: { c: Valid }) {
  return (
    <div style={{ width: 494, height: 349, borderRadius: 10, display: "flex", overflow: "hidden", background: "#FFFCF4", boxShadow: "0 30px 60px rgba(0,0,0,.45), 0 0 0 6px rgba(255,255,255,.12)" }}>
      <div style={{ width: 145, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", padding: "28px 0 24px", background: "linear-gradient(165deg,#0F6A57 0%,#0B4F42 55%,#073A31 100%)" }}>
        <Logo s={30} />
        <div style={{ marginTop: 8, fontSize: 7, fontWeight: 700, letterSpacing: 2.4, color: "#F3D98B" }}>BIDYAVA IDIOMS</div>
        <div style={{ flex: 1, display: "flex", alignItems: "center" }}><Seal s={84} /></div>
        <div style={{ width: 54, height: 54, borderRadius: 8, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 7, color: "#0B3D33" }}>QR</div>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "30px 30px 22px 32px", border: "1px solid #E2C477", margin: 7, marginLeft: 7 }}>
        <div style={{ fontFamily: "Serif", fontSize: 28, letterSpacing: 4, color: "#0B3D33" }}>CERTIFICATE</div>
        <div style={{ marginTop: 4, fontSize: 7.5, fontWeight: 600, letterSpacing: 3.6, color: "#B8892B" }}>OF ACHIEVEMENT</div>
        <div style={{ marginTop: 18, fontSize: 6, fontWeight: 600, letterSpacing: 2, color: "#8E8E93" }}>PROUDLY PRESENTED TO</div>
        <div style={{ marginTop: 2, fontFamily: "Script", fontSize: 34, color: "#0B3D33" }}>{c.holderName}</div>
        <div style={{ width: 246, height: 1, background: GOLD }} />
        <div style={{ marginTop: 10, fontSize: 8.5, color: "#48484A" }}>for successfully completing the mission</div>
        <div style={{ marginTop: 3, fontSize: 17, fontWeight: 700, color: "#0B6B57" }}>{c.missionTitle}</div>
        <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
          {[[String(c.stats.items), "LEARNED"], [`${c.stats.accuracy}%`, "FINAL EXAM"], [`${c.stats.daysDone}/${c.stats.daysTotal}`, "DAYS"]].map(([v, l]) => (
            <div key={l} style={{ flex: 1, display: "flex", flexDirection: "column", paddingTop: 6, borderTop: "1px solid #E7CF8E" }}>
              <div style={{ fontFamily: "Serif", fontSize: 15, color: "#0B3D33" }}>{v}</div>
              <div style={{ marginTop: 3, fontSize: 5.5, color: "#6B6B70", letterSpacing: 0.6 }}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", justifyContent: "flex-end", fontSize: 7, fontWeight: 700, letterSpacing: 1, color: "#0B3D33" }}>{c.code}</div>
      </div>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ width: 1200, height: 630, display: "flex", position: "relative", overflow: "hidden", color: "#fff", fontFamily: "Inter", background: "linear-gradient(150deg,#0F6A57 0%,#0B4F42 52%,#062F28 100%)" }}>
      <div style={{ position: "absolute", left: 650, top: -60, width: 720, height: 720, borderRadius: 720, border: "2px solid rgba(243,217,139,.12)", display: "flex" }} />
      <div style={{ position: "absolute", left: 730, top: 20, width: 560, height: 560, borderRadius: 560, border: "2px solid rgba(243,217,139,.1)", display: "flex" }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 900, height: 560, display: "flex", backgroundImage: "radial-gradient(circle at 0% 0%, rgba(255,255,255,.12), rgba(255,255,255,0) 60%)" }} />
      {children}
    </div>
  );
}

function Brand() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <Logo s={48} />
      <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: 4.5, color: "#F3D98B" }}>BIDYAVA IDIOMS</div>
    </div>
  );
}

function ValidCard({ c }: { c: Valid }) {
  const first = c.holderName.trim().split(/\s+/)[0];
  const url = c.verifyUrl.replace(/^https?:\/\//, "");
  return (
    <Frame>
      <div style={{ position: "absolute", left: 64, top: 58, width: 580, display: "flex", flexDirection: "column" }}>
        <Brand />
        <div style={{ marginTop: 40, display: "flex", alignSelf: "flex-start", alignItems: "center", padding: "10px 18px", borderRadius: 99, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.2)", fontSize: 20, fontWeight: 600 }}>
          {first} earned a new certificate
        </div>
        <div style={{ marginTop: 22, fontFamily: "Script", fontSize: 64, lineHeight: 1.1, color: "#FBE7A6" }}>{c.holderName}</div>
        <div style={{ marginTop: 10, fontSize: 26, fontWeight: 400, opacity: 0.9 }}>completed the</div>
        <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.1, letterSpacing: -0.5 }}>{c.missionTitle}</div>
        <div style={{ marginTop: 26, display: "flex", gap: 12 }}>
          {[[String(c.stats.items), c.track === "MIXED" ? "pairs" : "idioms"], [`${c.stats.accuracy}%`, "accuracy"], [`${c.stats.daysDone}/${c.stats.daysTotal}`, "days"]].map(([v, l]) => (
            <div key={l} style={{ display: "flex", gap: 6, padding: "10px 16px", borderRadius: 14, background: "rgba(255,255,255,.1)", fontSize: 20, fontWeight: 600 }}>
              <span style={{ color: "#FBE7A6", fontWeight: 700 }}>{v}</span><span>{l}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: 64, bottom: 50, display: "flex", alignItems: "center", gap: 12, fontSize: 21, fontWeight: 600 }}>
        <div style={{ width: 30, height: 30, borderRadius: 30, background: "#34C759", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <span>Verified ·</span><span style={{ color: "#FBE7A6" }}>{url}</span>
      </div>
      <div style={{ position: "absolute", left: 668, top: 150, display: "flex", transform: "rotate(-5deg)" }}><MiniCert c={c} /></div>
      <div style={{ position: "absolute", left: 1040, top: 398, display: "flex" }}><Seal s={120} /></div>
    </Frame>
  );
}

/** private / revoked / not_found: a plain brand card that never leaks details. */
function PlainCard({ title, sub, code, tone }: { title: string; sub: string; code: string; tone: "ok" | "bad" }) {
  return (
    <Frame>
      <div style={{ position: "absolute", left: 64, top: 58, right: 64, bottom: 58, display: "flex", flexDirection: "column" }}>
        <Brand />
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: 64, background: tone === "ok" ? "#34C759" : "#FF3B30", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="34" height="34" viewBox="0 0 24 24">{tone === "ok"
              ? <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
              : <path d="M7 7l10 10M17 7 7 17" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />}</svg>
          </div>
          <div style={{ fontSize: 60, fontWeight: 700, letterSpacing: -1 }}>{title}</div>
        </div>
        <div style={{ marginTop: 16, fontSize: 28, opacity: 0.85 }}>{sub}</div>
        <div style={{ marginTop: 28, display: "flex", alignSelf: "flex-start", padding: "10px 18px", borderRadius: 14, background: "rgba(255,255,255,.1)", fontSize: 24, fontWeight: 700, letterSpacing: 2, color: "#FBE7A6" }}>{code}</div>
      </div>
    </Frame>
  );
}

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = decodeURIComponent(raw).toUpperCase();
  let r: VerifyResponse | null = null;
  try { r = await verifyOnServer(code); } catch { r = null; }
  const el =
    r?.state === "valid" ? <ValidCard c={r.certificate} />
      : r?.state === "private" ? <PlainCard tone="ok" title="Valid certificate" sub={r.certificate.missionTitle} code={code} />
        : r?.state === "revoked" ? <PlainCard tone="bad" title="Certificate revoked" sub={r.certificate.missionTitle} code={code} />
          : <PlainCard tone="bad" title="Certificate not found" sub="Check the ID and try again" code={code} />;
  return new ImageResponse(el, { ...size, fonts: await fonts() });
}

