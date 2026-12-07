"use client";
/* W1 / W2 / W3 — public certificate verification. English only, no login. States: valid · private · revoked · not_found. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { VerifyResponse } from "@phrase/shared/api";
import { say } from "@phrase/shared/copy";
import { shareCaption, shareLinks } from "@phrase/shared/share";
import { Art, LogoMark } from "@/components/art";
import { Icon } from "@/components/icon";
import { ErrorState, Loading } from "@/components/kit";
import { FluidCertificate } from "@/components/cert/certificate";
import { CopyIcon, FacebookLogo, LI_BLUE, LinkedInLogo } from "@/components/cert/share";
import { certDate, toCertView } from "@/components/mission";
import { useVerify } from "@/lib/api/hooks";

type Valid = Extract<VerifyResponse, { state: "valid" }>["certificate"];

const TRACK_NAME = { ENGLISH: "English", BANGLA: "Bangla", MIXED: "Mixed (English–Bangla)" } as const;
const UNIT = { ENGLISH: "English idioms", BANGLA: "Bangla idioms", MIXED: "idiom pairs" } as const;
const DIFF = { BEGINNER: "Beginner", INTERMEDIATE: "Intermediate", ADVANCED: "Advanced" } as const;

function Check({ s }: { s: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="12" fill="#1E9E4A" />
      <path d="M6.5 12.5l3.5 3.5 7.5-8" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Nav() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <header className="vw-nav">
      <Link href="/" className="row g10" style={{ minWidth: 0 }}><LogoMark size={32} /><span className="vw-brand">Bidyava: Phrases and Idioms</span></Link>
      <span className="vw-desk" style={{ color: "#C7C7CC" }}>|</span>
      <span className="vw-desk" style={{ color: "#5E5E63", fontSize: 15 }}>Certificate verification</span>
      <div style={{ flex: 1 }} />
      <form className="vw-search vw-desk" role="search" onSubmit={(e) => { e.preventDefault(); const v = q.trim().toUpperCase(); if (v) router.push(`/v/${encodeURIComponent(v)}`); }}>
        <Icon name="search" size={16} />
        <input aria-label="Check another ID" placeholder="Check another ID" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <Link href="/" className="vw-pill" style={{ background: "#0B8A6F", color: "#fff" }}>Get the app</Link>
    </header>
  );
}

function Kv({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="vw-kv"><span className="vw-k">{k}</span><span className="vw-v">{children}</span></div>;
}

function useCopy(url: string) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); } catch {
      const t = document.createElement("textarea"); t.value = url; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } finally { t.remove(); }
    }
    setDone(true); setTimeout(() => setDone(false), 1800);
  };
  return { done, copy };
}

function ValidView({ c }: { c: Valid }) {
  const view = toCertView(c);
  const input = { code: c.code, name: c.holderName, mission: c.missionTitle, track: c.shareTrack, days: c.stats.daysTotal, items: c.stats.items, accuracy: c.stats.accuracy, issuedAt: new Date(c.issuedAt) };
  const links = shareLinks(input, shareCaption(input));
  const { done, copy } = useCopy(c.verifyUrl);
  const pdf = () => { if (c.pdfUrl) window.open(c.pdfUrl, "_blank", "noopener"); else window.print(); };
  const s = c.stats;
  const completed = `${s.daysDone} of ${s.daysTotal} days · ${s.items} ${UNIT[c.track]}`;
  const exam = s.finalScore != null && s.finalTotal ? `${s.accuracy}% (${s.finalScore} / ${s.finalTotal})` : `${s.accuracy}%`;
  const covered = [`${s.items} ${UNIT[c.track]}`, ...c.coveredTopics.slice(0, 5), `${s.daysTotal} daily lessons`, s.finalTotal ? `Final exam · ${s.finalTotal} questions` : "Final check"];
  if (s.difficulty) covered.splice(1, 0, `${DIFF[s.difficulty]} level`);
  const since = new Date(c.memberSince).toLocaleDateString("en-US", { month: "short", year: "numeric" });

  const valid = (
    <div className="vw-ok">
      <span className="vw-desk"><Check s={40} /></span><span className="vw-mob"><Check s={30} /></span>
      <div><div className="vw-ok-t">Valid certificate</div><div className="vw-ok-b">Issued by Bidyava: Phrases and Idioms<span className="vw-desk"> · checked just now</span></div></div>
    </div>
  );
  return (
    <div className="vw-grid">
      <div className="vw-mob">{valid}</div>
      <div className="vw-main">
        <div className="print-area"><FluidCertificate c={view} radius={16} /></div>
        <div className="vw-actions vw-desk">
          <button type="button" className="vw-pill line" onClick={pdf}><Icon name="download" size={17} /> Download PDF</button>
          <a className="vw-pill" style={{ background: LI_BLUE, color: "#fff" }} href={links.linkedinAddToProfile} target="_blank" rel="noopener"><LinkedInLogo size={18} bg="#fff" fg={LI_BLUE} /> Add to LinkedIn</a>
          <a className="vw-pill line" href={links.facebook} target="_blank" rel="noopener"><FacebookLogo size={18} /> Share</a>
          <button type="button" className="vw-pill line" onClick={copy}><CopyIcon size={17} /> {done ? "Copied" : "Copy link"}</button>
        </div>
      </div>
      <aside className="vw-side">
        <div className="vw-desk">{valid}</div>
        <div className="vw-card" style={{ paddingBottom: 6 }}>
          <div className="row g14" style={{ paddingBottom: 12 }}>
            <div className="vw-desk vw-avatar">{c.holderName.trim().charAt(0).toUpperCase()}</div>
            <div style={{ minWidth: 0 }}>
              <div className="vw-name">{c.holderName}</div>
              <div className="vw-k vw-desk">Certificate holder · {TRACK_NAME[c.track]} track · member since {since}</div>
            </div>
          </div>
          <Kv k="Program">{c.missionTitle}</Kv>
          <div className="vw-desk"><Kv k="Track">{TRACK_NAME[c.track]}{s.difficulty ? ` · ${DIFF[s.difficulty]}` : ""}</Kv></div>
          <Kv k="Completed">{completed}</Kv>
          <Kv k="Final exam">{exam}</Kv>
          <div className="vw-desk"><Kv k="Issued">{certDate(c.issuedAt)}</Kv></div>
          <Kv k="Certificate ID"><span className="vw-mono">{c.code}</span></Kv>
        </div>
        <div className="vw-card vw-desk" style={{ paddingBottom: 18 }}>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>What was covered</div>
          <div className="row wrap g8">{covered.map((x) => <span key={x} className="vw-chip">{x}</span>)}</div>
        </div>
        <div className="vw-actions vw-mob">
          <button type="button" className="vw-pill line grow" onClick={pdf}><Icon name="download" size={16} /> PDF</button>
          <button type="button" className="vw-pill line grow" onClick={copy}><CopyIcon size={16} /> {done ? "Copied" : "Copy link"}</button>
        </div>
        <div className="vw-note">
          <Icon name="info" size={16} color="#8E8E93" />
          <span>These details come from our records, not from the image. If a certificate someone shows you doesn’t match this page, it isn’t genuine. Viewed {c.views.toLocaleString("en-US")} {c.views === 1 ? "time" : "times"}.</span>
        </div>
      </aside>
    </div>
  );
}

function Status({ tone, title, body, rows }: { tone: "ok" | "bad"; title: string; body: React.ReactNode; rows: [string, React.ReactNode][] }) {
  return (
    <div className="vw-narrow">
      <div className={tone === "ok" ? "vw-ok" : "vw-bad"}>
        {tone === "ok" ? <Check s={36} /> : <Art name="xBadge" size={40} />}
        <div><div className="vw-ok-t">{title}</div><div className="vw-ok-b">{body}</div></div>
      </div>
      <div className="vw-card" style={{ paddingTop: 6, paddingBottom: 6 }}>
        {rows.map(([k, v]) => <div key={k} className="vw-kvwrap"><Kv k={k}>{v}</Kv></div>)}
      </div>
    </div>
  );
}

function NotFound({ code }: { code: string }) {
  const router = useRouter();
  const [v, setV] = useState(code);
  const m = say("certificate.not_found", { lang: "EN" });
  return (
    <div className="vw-narrow">
      <div className="col g10 center" style={{ alignItems: "center", textAlign: "center", padding: "30px 8px 6px" }}>
        <Art name="xBadge" size={84} />
        <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-.02em" }}>{m.title}</h1>
        {m.body && <p style={{ fontSize: 15, lineHeight: 1.45, color: "#5E5E63" }}>{m.body}</p>}
      </div>
      <form className="vw-card col g10" onSubmit={(e) => { e.preventDefault(); const x = v.trim().toUpperCase(); if (x) router.push(`/v/${encodeURIComponent(x)}`); }}>
        <label className="vw-k" htmlFor="vid">Certificate ID</label>
        <input id="vid" className="vw-idinput" value={v} onChange={(e) => setV(e.target.value)} autoCapitalize="characters" spellCheck={false}
          style={{ boxShadow: v.trim().toUpperCase() === code.toUpperCase() ? "0 0 0 2px #FF3B30 inset" : undefined }} />
        <button type="submit" className="vw-pill" style={{ height: 48, justifyContent: "center", background: "#0B8A6F", color: "#fff", fontSize: 16 }}>Check again</button>
      </form>
    </div>
  );
}

export function VerifyView({ code, initial }: { code: string; initial?: VerifyResponse }) {
  const q = useVerify(code, initial);
  const r = q.data;
  let body: React.ReactNode;
  if (q.isError) body = <div className="vw-narrow"><ErrorState error={q.error} retry={() => q.refetch()} /></div>;
  else if (!r) body = <Loading />;
  else if (r.state === "valid") body = <ValidView c={r.certificate} />;
  else if (r.state === "private") body = (
    <Status tone="ok" title="Valid certificate" body="Issued by Bidyava: Phrases and Idioms · the holder keeps the details private"
      rows={[["Program", r.certificate.missionTitle], ["Issued", certDate(r.certificate.issuedAt)], ["Certificate ID", <span key="c" className="vw-mono">{r.certificate.code}</span>]]} />
  );
  else if (r.state === "revoked") body = (
    <Status tone="bad" title="Certificate revoked" body={`Revoked on ${certDate(r.certificate.revokedAt)}. It is no longer valid.`}
      rows={[["Program", r.certificate.missionTitle], ["Issued", certDate(r.certificate.issuedAt)], ["Revoked", certDate(r.certificate.revokedAt)],
        ...(r.certificate.revokeReason ? [["Reason", r.certificate.revokeReason] as [string, string]] : []), ["Certificate ID", <span key="c" className="vw-mono">{r.certificate.code}</span>]]} />
  );
  else body = <NotFound code={r.code} />;
  return (
    <div className="vw" lang="en" translate="no">
      <Nav />
      <main className="vw-body">{body}</main>
    </div>
  );
}
