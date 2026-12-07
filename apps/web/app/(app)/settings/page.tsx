"use client";
/* 36 Settings — track, level, practice level, goal, notifications, language, message style, account, log out. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Difficulty, PracticeLevel, Track, UpdateMeBody } from "@phrase/shared/api";
import { say as sayCopy } from "@phrase/shared/copy";
import { Icon, Sym, type IconName, type SymColor } from "@/components/icon";
import { Chev, ErrorState, Loading, Sheet, SheetClose, Toggle, Topbar, useToast } from "@/components/kit";
import { DIFF_LABEL, LEVEL_LABEL, TRACK_LABEL, useI18n } from "@/lib/i18n";
import { GOALS } from "@/lib/onboard";
import { fmtTime, usePrefs } from "@/lib/prefs";
import { useDeleteMe, useMe, useSignOut, useUpdateMe } from "@/lib/api/hooks";

type Pick = "track" | "level" | "practiceLevel" | "dailyGoal" | "reminder" | "account" | "logout" | "delete" | null;

function Row({ icon, color, label, value, onClick, href, right }: { icon: IconName; color: SymColor; label: string; value?: string; onClick?: () => void; href?: string; right?: React.ReactNode }) {
  const inner = (
    <>
      <Sym name={icon} color={color} />
      <span className="grow" style={{ fontSize: 16 }}>{label}</span>
      {value && <span className="cap clamp1" style={{ fontSize: 15, maxWidth: "48%" }} translate="no">{value}</span>}
      {right ?? <Chev />}
    </>
  );
  if (href) return <Link href={href} className="li">{inner}</Link>;
  if (onClick) return <button type="button" className="li" onClick={onClick}>{inner}</button>;
  return <div className="li">{inner}</div>;
}

function Options<T extends string | number>({ value, options, onPick }: { value: T; options: { id: T; label: string; cap?: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="list" role="radiogroup">
      {options.map((o) => (
        <button key={String(o.id)} type="button" role="radio" aria-checked={value === o.id} className="li" onClick={() => onPick(o.id)}>
          <div className="grow"><div className="h3" style={{ fontSize: 16 }}>{o.label}</div>{o.cap && <div className="cap">{o.cap}</div>}</div>
          <span className={`radio${value === o.id ? " on" : ""}`} />
        </button>
      ))}
    </div>
  );
}

export default function Settings() {
  const { t, n, bn, lang, setLang, voice, say } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const me = useMe();
  const update = useUpdateMe();
  const signOut = useSignOut();
  const deleteMe = useDeleteMe();
  const [prefs, setPref] = usePrefs();
  const [open, setOpen] = useState<Pick>(null);
  const [name, setName] = useState("");
  const close = () => setOpen(null);
  const top = <Topbar title={t("Settings", "সেটিংস")} backHref="/profile" />;
  if (me.isError) return <div className="page">{top}<ErrorState error={me.error} retry={() => me.refetch()} /></div>;
  if (!me.data) return <div className="page">{top}<Loading /></div>;
  const u = me.data;

  const save = (b: UpdateMeBody) => update.mutate(b, {
    onSuccess: () => { close(); toast({ title: t("Saved", "সেভ হয়েছে"), icon: "check" }); },
    onError: () => toast({ title: say("error.save_failed").title, body: say("error.save_failed").body, icon: "x" }),
  });
  const goalLabel = (g: number) => t(`${g} items`, `${n(g)}টা`);
  const logout = sayCopy("auth.logout_confirm", { lang, voice });
  const del = sayCopy("account.delete_confirm", { lang, voice });

  const sheet = (title: string, body: React.ReactNode) => (
    <>
      <div className="row between"><div className="h2">{title}</div><SheetClose onClose={close} /></div>
      {body}
    </>
  );

  let content: React.ReactNode = null;
  if (open === "track") content = sheet(t("Learning track", "শেখার ট্র্যাক"), (
    <Options<Track> value={u.track} onPick={(v) => save({ track: v })} options={[
      { id: "ENGLISH", label: t(...TRACK_LABEL.ENGLISH), cap: t("English idioms & phrases", "ইংলিশ ইডিয়ম ও ফ্রেজ") },
      { id: "BANGLA", label: t(...TRACK_LABEL.BANGLA), cap: t("Bangla বাগধারা", "বাংলা বাগধারা") },
      { id: "MIXED", label: t(...TRACK_LABEL.MIXED), cap: t("Both, with English ⇄ Bangla pairs", "দুটোই, সাথে ইংলিশ ⇄ বাংলা জোড়া") },
    ]} />
  ));
  if (open === "level") content = sheet(t("Level", "লেভেল"), (
    <Options<Difficulty> value={u.level} onPick={(v) => save({ level: v })} options={(Object.keys(DIFF_LABEL) as Difficulty[]).map((d) => ({ id: d, label: t(...DIFF_LABEL[d]) }))} />
  ));
  if (open === "practiceLevel") content = sheet(t("Practice level", "প্র্যাকটিস লেভেল"), (
    <Options<PracticeLevel> value={u.practiceLevel} onPick={(v) => save({ practiceLevel: v })} options={[
      { id: "AUTO", label: t(...LEVEL_LABEL.AUTO), cap: t("Adapts up/down as you answer", "উত্তর অনুযায়ী লেভেল বদলায়") },
      { id: "EASY", label: t(...LEVEL_LABEL.EASY), cap: t("Multiple choice with hints", "হিন্ট সহ অপশন থেকে বাছাই") },
      { id: "MEDIUM", label: t(...LEVEL_LABEL.MEDIUM), cap: t("Mixed question types", "নানা রকম প্রশ্ন") },
      { id: "HARD", label: t(...LEVEL_LABEL.HARD), cap: t("Type the answer, no hints", "উত্তর টাইপ করো, হিন্ট নেই") },
    ]} />
  ));
  if (open === "dailyGoal") content = sheet(t("Daily goal", "দৈনিক লক্ষ্য"), (
    <Options<number> value={u.dailyGoal} onPick={(v) => save({ dailyGoal: v })}
      options={GOALS.map(([g, en, b, min]) => ({ id: g, label: `${goalLabel(g)} · ${t(en, b)}`, cap: t(`~${min} min a day`, `দিনে ~${n(min)} মিনিট`) }))} />
  ));
  if (open === "reminder") content = sheet(t("Reminder time", "রিমাইন্ডারের সময়"), (
    <>
      <div className="input"><Icon name="clock" size={20} /><input type="time" value={prefs.reminderTime} onChange={(e) => e.target.value && setPref("reminderTime", e.target.value)} aria-label={t("Reminder time", "রিমাইন্ডারের সময়")} /></div>
      <div className="cap">{t("Saved to your account. We’ll remind you if today’s goal isn’t done.", "তোমার অ্যাকাউন্টে সেভ থাকবে। আজকের লক্ষ্য পূরণ না হলে মনে করিয়ে দেব।")}</div>
      <button type="button" className="btn" onClick={close}>{t("Done", "হয়ে গেছে")}</button>
    </>
  ));
  if (open === "account") content = sheet(t("Account", "অ্যাকাউন্ট"), (
    <>
      <div className="col g8">
        <label className="over" htmlFor="nm">{t("Name", "নাম")}</label>
        <div className="input"><Icon name="user" size={20} /><input id="nm" translate="no" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></div>
        <div className="input" aria-disabled><Icon name="mail" size={20} /><input translate="no" value={u.email ?? ""} readOnly aria-label={t("Email", "ইমেইল")} /></div>
      </div>
      <button type="button" className="btn" disabled={update.isPending || name.trim().length < 1 || name.trim() === u.name} onClick={() => save({ name: name.trim() })}>{t("Save", "সেভ করো")}</button>
      <button type="button" className="btn ghost" style={{ color: "var(--bad)" }} onClick={() => setOpen("delete")}><Icon name="trash" size={18} /> {t("Delete account", "অ্যাকাউন্ট মুছে ফেলো")}</button>
    </>
  ));
  if (open === "logout") content = (
    <>
      <div className="col g8 center" style={{ alignItems: "center" }}><div className="h2">{logout.title}</div>{logout.body && <div className="body">{logout.body}</div>}</div>
      <button type="button" className="btn" style={{ background: "var(--bad)" }} disabled={signOut.isPending}
        onClick={() => signOut.mutate(undefined, { onSuccess: () => router.replace("/login"), onError: () => toast({ title: say("error.server").title, icon: "x" }) })}>
        <Icon name="logout" size={18} /> {t("Log out", "লগ আউট")}</button>
      <button type="button" className="btn ghost" onClick={close}>{t("Cancel", "বাতিল")}</button>
    </>
  );
  if (open === "delete") content = (
    <>
      <div className="col g8 center" style={{ alignItems: "center" }}><div className="h2">{del.title}</div>{del.body && <div className="body">{del.body}</div>}</div>
      <button type="button" className="btn" style={{ background: "var(--bad)" }} disabled={deleteMe.isPending}
        onClick={() => deleteMe.mutate(undefined, { onSuccess: () => router.replace("/login"), onError: () => toast({ title: say("error.server").title, icon: "x" }) })}>
        <Icon name="trash" size={18} /> {t("Delete my account", "অ্যাকাউন্ট মুছে ফেলো")}</button>
      <button type="button" className="btn ghost" onClick={close}>{t("Cancel", "বাতিল")}</button>
    </>
  );

  return (
    <div className="page">
      {top}
      <div className="ghead">{t("Learning", "শেখা")}</div>
      <div className="list icons">
        <Row icon="globe" color="purple" label={t("Learning track", "শেখার ট্র্যাক")} value={t(...TRACK_LABEL[u.track])} onClick={() => setOpen("track")} />
        <Row icon="target" color="blue" label={t("Level", "লেভেল")} value={t(...DIFF_LABEL[u.level])} onClick={() => setOpen("level")} />
        <Row icon="gauge" color="orange" label={t("Practice level", "প্র্যাকটিস লেভেল")} value={t(...LEVEL_LABEL[u.practiceLevel])} onClick={() => setOpen("practiceLevel")} />
        <Row icon="zap" color="brand" label={t("Daily goal", "দৈনিক লক্ষ্য")} value={goalLabel(u.dailyGoal)} onClick={() => setOpen("dailyGoal")} />
      </div>

      <div className="ghead">{t("Notifications", "নোটিফিকেশন")}</div>
      <div className="list icons">
        <div className="li">
          <Sym name="bell" color="red" />
          <button type="button" className="grow" style={{ textAlign: "left", fontSize: 16, color: "inherit" }} onClick={() => setOpen("reminder")}>
            {t(`Daily reminder · ${fmtTime(prefs.reminderTime)}`, `রোজকার রিমাইন্ডার · ${n(fmtTime(prefs.reminderTime))}`)}
          </button>
          <Toggle on={prefs.reminder} onChange={(v) => setPref("reminder", v)} label={t("Daily reminder", "রোজকার রিমাইন্ডার")} />
        </div>
        <div className="li"><Sym name="flame" color="orange" /><span className="grow" style={{ fontSize: 16 }}>{t("Streak alerts", "স্ট্রিক সতর্কতা")}</span>
          <Toggle on={prefs.notifStreak} onChange={(v) => setPref("notifStreak", v)} label={t("Streak alerts", "স্ট্রিক সতর্কতা")} /></div>
        <div className="li"><Sym name="flag" color="pink" /><span className="grow" style={{ fontSize: 16 }}>{t("Mission alerts", "মিশন অ্যালার্ট")}</span>
          <Toggle on={prefs.notifMission} onChange={(v) => setPref("notifMission", v)} label={t("Mission alerts", "মিশন অ্যালার্ট")} /></div>
        <div className="li"><Sym name="volume" color="teal" /><span className="grow" style={{ fontSize: 16 }}>{t("Sounds", "সাউন্ড")}</span>
          <Toggle on={prefs.sound} onChange={(v) => setPref("sound", v)} label={t("Sounds", "সাউন্ড")} /></div>
      </div>

      <div className="ghead">{t("App", "অ্যাপ")}</div>
      <div className="list icons">
        <div className="li">
          <Sym name="globe" color="blue" />
          <span className="grow" style={{ fontSize: 16 }}>{t("App language", "অ্যাপের ভাষা")}</span>
          <div className="seg" style={{ width: 132 }} role="radiogroup" aria-label={t("App language", "অ্যাপের ভাষা")}>
            {(["BN", "EN"] as const).map((l) => (
              <div key={l} role="radio" aria-checked={lang === l} tabIndex={0} className={lang === l ? "on" : ""} style={{ cursor: "pointer", height: 28, fontSize: 13 }}
                onClick={() => setLang(l)} onKeyDown={(e) => e.key === "Enter" && setLang(l)}>{l === "BN" ? "বাংলা" : "English"}</div>
            ))}
          </div>
        </div>
        <Row icon="key" color="gray" label={bn ? "অ্যাকাউন্ট" : "Account"} value={u.email ?? undefined} onClick={() => { setName(u.name ?? ""); setOpen("account"); }} />
      </div>
      {(u.role === "ADMIN" || u.role === "EDITOR") && (
        <div className="list icons"><Row icon="shield" color="indigo" label={t("Admin panel", "অ্যাডমিন প্যানেল")} href="/admin" /></div>
      )}
      <div className="list">
        <button type="button" className="li" style={{ justifyContent: "center" }} onClick={() => setOpen("logout")}>
          <span style={{ color: "var(--bad)", fontSize: 16 }}>{t("Log out", "লগ আউট")}</span>
        </button>
      </div>
      <div className="gfoot center" style={{ marginTop: 0 }}>Bidyava: Phrases and Idioms · v1.0</div>

      <Sheet open={!!open} onClose={close} label={t("Settings", "সেটিংস")}>{content}</Sheet>
    </div>
  );
}
