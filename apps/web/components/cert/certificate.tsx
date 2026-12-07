"use client";
/* The certificate — one design everywhere (app, verify page, share preview). Ported from design/src/cert.py.
   The inner layout is always 1123 × 794 and scaled with a CSS transform. All English (translate="no"). */
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "../art";
import { GOLD, Guilloche, Qr, SANS, SCRIPT, SERIF, Seal, Signature } from "./parts";

export type CertView = {
  name: string;
  mission: string;
  track: string; // "English track · Intermediate"
  items: string;
  unit: string; // "English idioms"
  accuracy: string;
  days: string; // "7/7"
  date: string; // "3 December 2026"
  code: string;
  url: string; // without scheme
};

export const CERT_W = 1123;
export const CERT_H = 794;

function Stat({ v, l }: { v: string; l: string }) {
  return (
    <div style={{ flex: 1, paddingTop: 14, borderTop: "2px solid #E7CF8E" }}>
      <div style={{ font: `600 34px/1 ${SERIF}`, color: "#0B3D33" }}>{v}</div>
      <div style={{ marginTop: 8, font: `500 13px/1.2 ${SANS}`, letterSpacing: ".06em", color: "#6B6B70", textTransform: "uppercase" }}>{l}</div>
    </div>
  );
}

const goldText: React.CSSProperties = { background: GOLD, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" };

export function CertBody({ c }: { c: CertView }) {
  return (
    <div style={{ position: "absolute", inset: 0, background: "#FFFCF4", overflow: "hidden" }}>
      {/* main */}
      <div style={{ position: "absolute", left: 330, right: 0, top: 0, bottom: 0, padding: "68px 72px 54px 76px", display: "flex", flexDirection: "column" }}>
        <Guilloche w={793} h={794} color="#0B6B57" opacity={0.05} cx={735} cy={70} R={340} />
        <div style={{ position: "relative", font: `400 64px/1 ${SERIF}`, letterSpacing: ".14em", color: "#0B3D33" }}>CERTIFICATE</div>
        <div style={{ position: "relative", marginTop: 12, font: `600 17px/1 ${SANS}`, letterSpacing: ".5em", alignSelf: "flex-start", ...goldText }}>OF ACHIEVEMENT</div>
        <div style={{ position: "relative", marginTop: 46, font: `600 13px/1 ${SANS}`, letterSpacing: ".32em", color: "#8E8E93" }}>PROUDLY PRESENTED TO</div>
        <div style={{ position: "relative", marginTop: 8, font: `400 76px/1.15 ${SCRIPT}`, color: "#0B3D33", whiteSpace: "nowrap" }}>{c.name}</div>
        <div style={{ position: "relative", width: 560, height: 2, background: GOLD }} />
        <div style={{ position: "relative", marginTop: 22, font: `400 19px/1.4 ${SANS}`, color: "#48484A" }}>for successfully completing the mission</div>
        <div style={{ position: "relative", marginTop: 6, font: `700 38px/1.15 ${SANS}`, color: "#0B6B57", letterSpacing: "-.01em" }}>{c.mission}</div>
        <div style={{ position: "relative", marginTop: 10 }}>
          <span style={{ display: "inline-block", padding: "6px 14px", borderRadius: 99, background: "#E7F4EF", color: "#0B6B57", font: `600 13px/1 ${SANS}`, letterSpacing: ".04em" }}>{c.track}</span>
        </div>
        <div style={{ position: "relative", display: "flex", gap: 28, marginTop: 34 }}>
          <Stat v={c.items} l={`${c.unit} learned`} />
          <Stat v={`${c.accuracy}%`} l="Final exam score" />
          <Stat v={c.days} l="Days completed" />
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ position: "relative", display: "flex", alignItems: "flex-end", gap: 34 }}>
          <div style={{ flex: 1 }}>
            <div style={{ marginBottom: -6 }}><Signature w={190} /></div>
            <div style={{ height: 1, background: "#C7C7CC" }} />
            <div style={{ marginTop: 8, font: `600 12.5px/1.3 ${SANS}`, color: "#1C1C1E" }}>Bidyava: Phrases and Idioms Learning Team</div>
          </div>
          <div style={{ flex: 0.8 }}>
            <div style={{ font: `500 17px/1 ${SERIF}`, color: "#1C1C1E", paddingBottom: 10 }}>{c.date}</div>
            <div style={{ height: 1, background: "#C7C7CC" }} />
            <div style={{ marginTop: 8, font: `600 12.5px/1.3 ${SANS}`, color: "#1C1C1E" }}>Date of issue</div>
          </div>
          <div style={{ flex: 1.5, textAlign: "right" }}>
            <div style={{ font: "700 15px/1 ui-monospace, Menlo, monospace", letterSpacing: ".08em", color: "#0B3D33", paddingBottom: 10 }}>{c.code}</div>
            <div style={{ height: 1, background: "#C7C7CC" }} />
            <div style={{ marginTop: 8, font: `500 12.5px/1.3 ${SANS}`, color: "#6B6B70", whiteSpace: "nowrap" }}>Verify at <b style={{ color: "#0B6B57" }}>{c.url}</b></div>
          </div>
        </div>
      </div>
      {/* side */}
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 330, overflow: "hidden", background: "linear-gradient(165deg,#0F6A57 0%,#0B4F42 55%,#073A31 100%)" }}>
        <Guilloche w={330} h={794} color="#F3D98B" opacity={0.22} cx={165} cy={360} R={250} />
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 60% at 50% 0%,rgba(255,255,255,.14),transparent 60%)" }} />
        <div style={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", padding: "64px 0 56px" }}>
          <LogoMark size={64} />
          <div style={{ marginTop: 16, font: `700 15px/1 ${SANS}`, letterSpacing: ".34em", ...goldText }}>BIDYAVA IDIOMS</div>
          <div style={{ flex: 1, display: "grid", placeItems: "center" }}><Seal size={200} /></div>
          <div style={{ background: "#fff", borderRadius: 16, padding: 10, boxShadow: "0 0 0 3px rgba(243,217,139,.6)" }}><Qr text={`https://${c.url}`} size={104} /></div>
          <div style={{ marginTop: 12, font: `600 12px/1 ${SANS}`, letterSpacing: ".18em", color: "#F3D98B" }}>SCAN TO VERIFY</div>
        </div>
      </div>
      <div style={{ position: "absolute", inset: "16px 16px 16px 346px", border: "1.5px solid #E2C477", pointerEvents: "none" }} />
      <div style={{ position: "absolute", inset: "22px 22px 22px 352px", border: ".75px solid #EAD7A0", pointerEvents: "none" }} />
      <div className="cert-glint" style={{ position: "absolute", top: "-20%", bottom: "-20%", left: -260, width: 140, background: "linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent)", transform: "skewX(-18deg)", pointerEvents: "none" }} />
    </div>
  );
}

/** Certificate at a fixed scale. */
export function Certificate({ c, scale = 1, radius = 14, shadow = true, style }: { c: CertView; scale?: number; radius?: number; shadow?: boolean; style?: React.CSSProperties }) {
  return (
    <div translate="no" style={{
      position: "relative", width: Math.round(CERT_W * scale), height: Math.round(CERT_H * scale), borderRadius: radius, overflow: "hidden", flexShrink: 0,
      boxShadow: shadow ? "0 1px 2px rgba(0,0,0,.08),0 14px 34px rgba(11,61,51,.22)" : undefined, ...style,
    }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: CERT_W, height: CERT_H, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <CertBody c={c} />
      </div>
    </div>
  );
}

/** Certificate that fills its container's width (keeps 1123:794). */
export function FluidCertificate({ c, radius = 14, shadow = true, maxWidth }: { c: CertView; radius?: number; shadow?: boolean; maxWidth?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.min(e.contentRect.width, maxWidth ?? Infinity)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxWidth]);
  return (
    <div ref={ref} style={{ width: "100%", aspectRatio: `${CERT_W} / ${CERT_H}`, maxWidth }}>
      {w > 0 && <Certificate c={c} scale={w / CERT_W} radius={radius} shadow={shadow} />}
    </div>
  );
}

/** 1200 × 630 link-preview card (og:image look) — used for the in-app share preview. */
export function SocialCard({ c }: { c: CertView }) {
  const first = c.name.split(/\s+/)[0];
  return (
    <div translate="no" style={{ position: "relative", width: 1200, height: 630, overflow: "hidden", background: "linear-gradient(150deg,#0F6A57 0%,#0B4F42 52%,#062F28 100%)", color: "#fff", fontFamily: SANS }}>
      <Guilloche w={1200} h={630} color="#F3D98B" opacity={0.16} cx={1010} cy={300} R={360} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(70% 90% at 0% 0%,rgba(255,255,255,.12),transparent 60%)" }} />
      <div style={{ position: "absolute", left: 64, top: 58, width: 560, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <LogoMark size={48} />
          <span style={{ font: `700 15px/1 ${SANS}`, letterSpacing: ".3em", ...goldText }}>BIDYAVA IDIOMS</span>
        </div>
        <div style={{ marginTop: 40, display: "inline-flex", alignSelf: "flex-start", alignItems: "center", gap: 10, padding: "10px 18px", borderRadius: 99, background: "rgba(255,255,255,.12)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.2)", font: `600 20px/1 ${SANS}` }}>
          <span aria-hidden>🎉</span> {first} earned a new certificate
        </div>
        <div style={{ marginTop: 26, font: `400 64px/1.05 ${SCRIPT}`, color: "#FBE7A6", whiteSpace: "nowrap" }}>{c.name}</div>
        <div style={{ marginTop: 14, font: `500 26px/1.3 ${SANS}`, opacity: 0.9 }}>completed the</div>
        <div style={{ font: `700 46px/1.1 ${SANS}`, letterSpacing: "-.01em" }}>{c.mission}</div>
        <div style={{ marginTop: 26, display: "flex", gap: 12 }}>
          {[[c.items, "idioms"], [`${c.accuracy}%`, "accuracy"], [c.days, "days"]].map(([v, l]) => (
            <span key={l} style={{ padding: "10px 16px", borderRadius: 14, background: "rgba(255,255,255,.1)", font: `600 20px/1 ${SANS}` }}><b style={{ color: "#FBE7A6" }}>{v}</b> {l}</span>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: 64, bottom: 50, display: "flex", alignItems: "center", gap: 12, font: `600 21px/1 ${SANS}` }}>
        <span style={{ width: 30, height: 30, borderRadius: "50%", background: "#34C759", display: "grid", placeItems: "center" }}>
          <svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        Verified · <span style={{ color: "#FBE7A6" }}>{c.url}</span>
      </div>
      <div style={{ position: "absolute", left: 668, top: 150, transform: "rotate(-5deg)", transformOrigin: "50% 50%" }}>
        <Certificate c={c} scale={0.44} radius={10} shadow={false} style={{ boxShadow: "0 30px 60px rgba(0,0,0,.45),0 0 0 6px rgba(255,255,255,.12)" }} />
      </div>
      <div style={{ position: "absolute", left: 1040, top: 398 }}><Seal size={120} /></div>
    </div>
  );
}

/** Show a fixed-size piece at a smaller size. */
export function Scaled({ w, h, scale, radius = 12, children }: { w: number; h: number; scale: number; radius?: number; children: React.ReactNode }) {
  return (
    <div style={{ position: "relative", width: Math.round(w * scale), height: Math.round(h * scale), borderRadius: radius, overflow: "hidden", flexShrink: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{children}</div>
    </div>
  );
}

/** Fluid scaled social card (fills its container width). */
export function FluidSocialCard({ c }: { c: CertView }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ width: "100%", aspectRatio: "1200 / 630" }}>
      {w > 0 && <Scaled w={1200} h={630} scale={w / 1200} radius={0}><SocialCard c={c} /></Scaled>}
    </div>
  );
}
