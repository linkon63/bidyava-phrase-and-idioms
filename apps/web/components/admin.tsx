"use client";
/* Admin shell + pieces (design/src/screens_admin.py). Desktop-first; staff tooling stays in English like the mockups. */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { ContentStatus, Lang, Track } from "@phrase/shared/api";
import { LogoMark } from "./art";
import { Icon, type IconName } from "./icon";
import { Avatar } from "./kit";
import { useAdminStats, useSession, useSignOut } from "@/lib/api/hooks";

const compact = (v: number) => (v >= 10_000 ? `${(v / 1000).toFixed(1)}k` : v.toLocaleString("en-US"));

type NavRow = [key: string, label: string, icon: IconName, href: string] | [section: string];
const NAV: NavRow[] = [
  ["OVERVIEW"], ["dashboard", "Dashboard", "grid", "/admin"],
  ["CONTENT"], ["items", "Items", "book", "/admin/items"], ["categories", "Categories", "tag", "/admin/categories"],
  ["questions", "Question bank", "layers", "/admin/questions"], ["import", "Bulk import", "upload", "/admin/import"],
  ["ENGAGE"], ["exams", "Exams", "clipboard", "/admin/exams"], ["missions", "Missions", "flag", "/admin/missions"],
  ["PEOPLE"], ["users", "Users", "users", "/admin/users"],
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const s = useSession();
  const stats = useAdminStats();
  const out = useSignOut();
  const c = stats.data?.content;
  const counts: Record<string, number | undefined> = {
    items: c?.items, categories: c?.categories, questions: c?.questions, exams: c?.exams, missions: c?.missions, users: stats.data?.users.total,
  };
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <div className="admin" lang="en">
      <nav className="side" aria-label="Admin">
        <div className="brandrow"><LogoMark size={32} /><span>Bidyava<small style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--ink-2)" }}>Phrases and Idioms</small></span><span className="tag" style={{ marginLeft: "auto", fontSize: 10, background: "var(--brand-50)", color: "var(--brand-700)" }}>ADMIN</span></div>
        {NAV.map((r) => r.length === 1 ? <div key={r[0]} className="sec">{r[0]}</div> : (
          <Link key={r[0]} href={r[3]} className={`nav${active(r[3]) ? " on" : ""}`} aria-current={active(r[3]) ? "page" : undefined}>
            <Icon name={r[2]} size={18} /><span>{r[1]}</span>{counts[r[0]] != null && <span className="count">{compact(counts[r[0]]!)}</span>}
          </Link>
        ))}
        <Link href="/home" className="nav" style={{ marginTop: 12 }}><Icon name="left" size={18} /><span>Back to app</span></Link>
        <div className="row g10 side-user">
          <Avatar name={s.data?.name ?? "A"} size={34} />
          <div className="grow" style={{ minWidth: 0 }}>
            <div className="clamp1" style={{ fontSize: 13, fontWeight: 700 }}>{s.data?.name ?? s.data?.email}</div>
            <div style={{ fontSize: 11, color: "var(--ink-3)" }}>{s.data?.role === "ADMIN" ? "Administrator" : "Content editor"}</div>
          </div>
          <button type="button" className="iconbtn" aria-label="Log out" onClick={() => out.mutate(undefined, { onSuccess: () => router.replace("/login") })}><Icon name="logout" size={16} /></button>
        </div>
      </nav>
      <div className="main">{children}</div>
    </div>
  );
}

export function APage({ crumb, title, actions, children }: { crumb: string; title: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <header className="ahead">
        <div className="col" style={{ gap: 2, minWidth: 0 }}><div className="crumb">{crumb}</div><h1 className="t row g8 wrap">{title}</h1></div>
        <div className="grow" />
        <div className="row g8 wrap aacts">{actions}</div>
      </header>
      <div className="abody">{children}</div>
    </>
  );
}

export function Btn({ icon, children, kind = "", ...p }: { icon?: IconName; kind?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`btn ${kind}`} {...p}>{icon && <Icon name={icon} size={16} />}{children}</button>;
}

export function Kpi({ label, value, icon, sub, color }: { label: string; value: React.ReactNode; icon?: IconName; sub?: React.ReactNode; color?: string }) {
  return (
    <div className="kpi">
      <div className="row between"><span className="cap" style={{ fontWeight: 700 }}>{label}</span>
        {icon && <span className="icotile" style={{ width: 34, height: 34, borderRadius: 10, background: "var(--brand-50)" }}><Icon name={icon} size={17} color="var(--brand)" /></span>}</div>
      <b style={color ? { color } : undefined}>{value}</b>{sub && <span className="cap">{sub}</span>}
    </div>
  );
}

export function StatusTag({ s }: { s: ContentStatus }) {
  const [cls, l] = s === "PUBLISHED" ? ["ok", "Published"] : s === "DRAFT" ? ["gray", "Draft"] : ["warn", "Archived"];
  return <span className={`tag ${cls}`}>{l}</span>;
}

export const LangTag = ({ l }: { l: Lang | Track | "MIX" }) => {
  const k = l === "EN" || l === "ENGLISH" ? "en" : l === "BN" || l === "BANGLA" ? "bn" : "mix";
  return <span className={`tag ${k}`}>{k === "en" ? "EN" : k === "bn" ? "BN" : "MIX"}</span>;
};

export const isBn = (s: string) => /[ঀ-৿]/.test(s);
export const BnText = ({ s, b }: { s: string; b?: boolean }) => (b ? <b className={isBn(s) ? "bn" : ""}>{s}</b> : <span className={isBn(s) ? "bn" : ""}>{s}</span>);

export function Field({ label, children, style }: { label: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return <label className="field" style={style}><span className="flabel">{label}</span>{children}</label>;
}

export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([id, l]) => (
        <div key={id} role="radio" aria-checked={value === id} tabIndex={0} className={`${value === id ? "on" : ""}${isBn(l) ? " bn" : ""}`} style={{ cursor: "pointer", padding: "0 8px" }}
          onClick={() => onChange(id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onChange(id)}>{l}</div>
      ))}
    </div>
  );
}

export const LEVELS: [import("@phrase/shared/api").Difficulty, string][] = [["BEGINNER", "Beginner"], ["INTERMEDIATE", "Intermediate"], ["ADVANCED", "Advanced"]];
export const TRACKS: [Track, string][] = [["ENGLISH", "English"], ["BANGLA", "বাংলা"], ["MIXED", "Mixed"]];
export const STATUSES: [ContentStatus, string][] = [["DRAFT", "Draft"], ["PUBLISHED", "Published"], ["ARCHIVED", "Archived"]];
export const cap1 = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

/** Inline "new exam / new mission" panel: titles, track (+ length for missions). Creates a DRAFT, the builder does the rest. */
export function NewContentPanel({ kind, pending, onCancel, onCreate }: {
  kind: "exam" | "mission";
  pending: boolean;
  onCancel: () => void;
  onCreate: (b: { slug: string; titleEn: string; titleBn: string; track: Track; durationDays: number }) => void;
}) {
  const [titleEn, setEn] = useState("");
  const [titleBn, setBn] = useState("");
  const [slug, setSlug] = useState("");
  const [track, setTrack] = useState<Track>("MIXED");
  const [days, setDays] = useState<"7" | "15">("7");
  const ok = titleEn.trim() && titleBn.trim();
  return (
    <form className="panel row g10 wrap" style={{ flexDirection: "row", alignItems: "center" }} aria-label={`New ${kind}`}
      onSubmit={(e) => { e.preventDefault(); if (ok) onCreate({ slug: slug.trim() || slugify(titleEn), titleEn: titleEn.trim(), titleBn: titleBn.trim(), track, durationDays: Number(days) }); }}>
      <input className="ainput" aria-label="Title (English)" placeholder="Title (English)" value={titleEn} onChange={(e) => setEn(e.target.value)} />
      <input className="ainput bn" aria-label="শিরোনাম (বাংলা)" placeholder="শিরোনাম (বাংলা)" value={titleBn} onChange={(e) => setBn(e.target.value)} />
      <input className="ainput" aria-label="slug (auto)" placeholder="slug (auto)" value={slug} onChange={(e) => setSlug(e.target.value)} />
      <Choice label="Track" value={track} options={TRACKS} onChange={setTrack} />
      {kind === "mission" && <Choice label="Length" value={days} options={[["7", "7 days"], ["15", "15 days"]]} onChange={setDays} />}
      <div className="grow" />
      <Btn kind="ghost sm" onClick={onCancel}>Cancel</Btn>
      <button type="submit" className="btn sm" disabled={pending || !ok}><Icon name="check" size={16} />Create draft</button>
    </form>
  );
}
