"use client";
/* 35 Certificate (verify link, share row, public on/off) · 35b share sheet · 35d Facebook paste · 35c shared on LinkedIn (?shared=1). */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, use, useState } from "react";
import type { CertificateResponse } from "@phrase/shared/api";
import { Art, Confetti, LogoMark } from "@/components/art";
import { Icon } from "@/components/icon";
import { ErrorState, Loading, Sheet, SheetClose, Toggle, Topbar, useToast } from "@/components/kit";
import { Certificate, FluidCertificate } from "@/components/cert/certificate";
import { CopyIcon, FacebookLogo, LI_BLUE, LinkedInLogo, useCertShare } from "@/components/cert/share";
import { toCertView } from "@/components/mission";
import { useI18n } from "@/lib/i18n";
import { useCertificate, useUpdateCertificate } from "@/lib/api/hooks";
import { errorKey } from "@/lib/api";

function Shared({ c, share }: { c: CertificateResponse; share: ReturnType<typeof useCertShare> }) {
  const { t, n, say } = useI18n();
  const router = useRouter();
  const done = say("share.done");
  const issued = new Date(c.issuedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  return (
    <>
      <div className="topbar" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="h3" style={{ color: "var(--brand)", padding: "8px 4px" }} onClick={() => router.replace(`/certificates/${c.id}`)}>{t("Done", "হয়ে গেছে")}</button>
      </div>
      <div style={{ position: "relative", height: 200, borderRadius: 30, background: "linear-gradient(160deg,var(--c-mint),var(--c-sky))", display: "grid", placeItems: "center", overflow: "hidden", flexShrink: 0 }}>
        <Confetti />
        <div className="a-float" style={{ transform: "rotate(-4deg)" }}><Certificate c={toCertView(c)} scale={214 / 1123} radius={8} /></div>
        <div style={{ position: "absolute", right: 58, bottom: 22 }}><Art name="checkBadge" size={62} /></div>
      </div>
      <div className="col g6 center"><h1 className="h1">{done.title}</h1>{done.body && <div className="body">{done.body}</div>}</div>
      <div className="card col g12" style={{ padding: 16 }}>
        <div className="row g12" style={{ alignItems: "flex-start" }}>
          <LinkedInLogo size={40} />
          <div className="grow col g2">
            <div className="h3">{t("Add it to your profile too", "প্রোফাইলেও রেখে দাও")}</div>
            <div className="cap">{t("It goes under Licenses & certifications — name, ID and verify link are filled in for you.", "Licenses & certifications অংশে বসে যাবে — নাম, আইডি আর যাচাই লিংক আগে থেকেই ভরা থাকবে।")}</div>
          </div>
        </div>
        <div translate="no" style={{ borderRadius: 12, background: "var(--surface-2)", padding: "10px 12px", display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: "var(--g-brand)", display: "grid", placeItems: "center", flexShrink: 0 }}><LogoMark size={26} /></div>
          <div style={{ minWidth: 0 }}>
            <div className="clamp1" style={{ fontSize: 14, fontWeight: 700 }}>{c.missionTitle}</div>
            <div style={{ fontSize: 12, color: "var(--ink-2)" }}>Bidyava: Phrases and Idioms · Issued {issued}</div>
            <div style={{ fontSize: 12, color: "var(--ink-3)" }}>Credential ID {c.code}</div>
          </div>
        </div>
        <button type="button" className="btn" style={{ background: LI_BLUE, height: 46, fontSize: 15.5 }} onClick={share.profile} disabled={!share.ready}>
          {t("Add to LinkedIn profile", "LinkedIn প্রোফাইলে যোগ করো")}
        </button>
      </div>
      <div className="row g10 cap" style={{ justifyContent: "center" }}><Icon name="eye" size={16} /> {t(`Opened ${c.views} times · we’ll tell you when someone checks it`, `${n(c.views)} বার খোলা হয়েছে · কেউ খুললে তোমাকে জানাবো`)}</div>
      <div className="bottom dock">
        <button type="button" className="btn sec" onClick={share.facebook} disabled={!share.ready}><FacebookLogo size={20} /> <span>{t("Share on Facebook too", "Facebook-এও শেয়ার করো")}</span></button>
      </div>
    </>
  );
}

function Cert({ id }: { id: string }) {
  const { t, say } = useI18n();
  const router = useRouter();
  const sp = useSearchParams();
  const toast = useToast();
  const q = useCertificate(id);
  const c = q.data;
  const update = useUpdateCertificate(id);
  const share = useCertShare(c, { onLinkedIn: () => router.push(`/certificates/${id}?shared=1`) });
  const [more, setMore] = useState(false);
  const [name, setName] = useState("");

  const top = (
    <Topbar title={t("Certificate", "সার্টিফিকেট")} backHref="/certificates"
      right={<button type="button" className="iconbtn" aria-label={t("More", "আরও")} onClick={() => { setName(c?.holderName ?? ""); setMore(true); }} disabled={!c}><Icon name="more" size={18} /></button>} />
  );
  if (q.isError) {
    const nf = errorKey(q.error) === "error.not_found";
    return <div className="page">{top}{nf ? <ErrorState error={q.error} /> : <ErrorState error={q.error} retry={() => q.refetch()} />}</div>;
  }
  if (!c) return <div className="page">{top}<Loading /></div>;
  if (sp.get("shared") === "1") return <div className="page"><Shared c={c} share={share} />{share.ui}</div>;

  const revoked = !!c.revokedAt;
  const pdf = () => { if (c.pdfUrl) window.open(c.pdfUrl, "_blank", "noopener"); else window.print(); };
  const canRename = c.shareCount === 0 && !revoked;

  return (
    <div className="page">
      {top}
      {revoked && (
        <div className="card rose row g10"><Icon name="x" size={20} color="var(--bad)" />
          <div className="grow"><div className="h3" style={{ fontSize: 15 }}>{t("This certificate was revoked", "এই সার্টিফিকেট বাতিল করা হয়েছে")}</div>
            {c.revokeReason && <div className="cap" translate="no">{c.revokeReason}</div>}</div></div>
      )}
      <div className="a-rise print-area" style={{ width: "100%", maxWidth: 640, margin: "0 auto" }}><FluidCertificate c={toCertView(c)} radius={12} /></div>
      <div className="card row g12" style={{ padding: "12px 14px" }}>
        <div style={{ width: 34, height: 34, borderRadius: "50%", background: "#E3F7EA", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name="shield" size={19} color="#1E9E4A" sw={2.2} /></div>
        <a href={`/v/${c.code}`} target="_blank" rel="noopener" className="grow col g2" style={{ minWidth: 0 }}>
          <div className="h3" style={{ fontSize: 15 }}>{t("Verified certificate", "যাচাই করা সার্টিফিকেট")}</div>
          <div translate="no" style={{ font: "600 13px/1.3 ui-monospace,Menlo,monospace", color: "var(--brand)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.verifyUrl.replace(/^https?:\/\//, "")}</div>
        </a>
        <button type="button" className="iconbtn" aria-label={t("Copy link", "লিংক কপি")} style={{ width: 36, height: 36, background: "var(--brand-50)", boxShadow: "none", color: "var(--brand)" }} onClick={share.copyLink}><CopyIcon /></button>
      </div>
      {!revoked && (
        <div className="col g10">
          <div className="row between"><span className="h3">{t("Share", "শেয়ার করো")}</span><span className="cap">{t("English caption ready", "ইংরেজি ক্যাপশন তৈরি থাকবে")}</span></div>
          {share.tiles}
        </div>
      )}
      <div className="list">
        <div className="li">
          <div className="grow col g2">
            <span style={{ fontSize: 16 }}>{t("Public link", "সবার জন্য খোলা লিংক")}</span>
            <span className="cap" style={{ fontSize: 12.5 }}>{t("When off, the link only says the certificate is real — no name or score.", "বন্ধ করলে লিংকে শুধু “আসল সার্টিফিকেট” দেখাবে, নাম আর স্কোর না")}</span>
          </div>
          <Toggle on={c.isPublic} label={t("Public link", "সবার জন্য খোলা লিংক")} onChange={(v) => update.mutate({ isPublic: v }, { onError: () => toast({ title: say("error.save_failed").title, icon: "x" }) })} />
        </div>
      </div>
      <div className="bottom dock" style={{ flexDirection: "row" }}>
        <button type="button" className="btn sec" onClick={pdf}><Icon name="download" size={18} /> <span translate="no">PDF</span></button>
        <button type="button" className="btn" onClick={share.openSheet} disabled={!share.ready || revoked}><Icon name="share" size={18} sw={2.2} /> {t("Share", "শেয়ার করো")}</button>
      </div>
      {share.ui}
      <Sheet open={more} onClose={() => setMore(false)} label={t("Certificate options", "সার্টিফিকেটের অপশন")}>
        <div className="row between"><div className="h2">{t("Certificate options", "সার্টিফিকেটের অপশন")}</div><SheetClose onClose={() => setMore(false)} /></div>
        <div className="col g8">
          <label className="over" htmlFor="holder">{t("Name on the certificate", "সার্টিফিকেটে নাম")}</label>
          <div className="input"><Icon name="user" size={20} /><input id="holder" translate="no" value={name} onChange={(e) => setName(e.target.value)} disabled={!canRename} maxLength={80} /></div>
          <div className="cap">{canRename ? t("Write it the way it should appear on LinkedIn. You can change it until you share.", "LinkedIn-এ যেভাবে দেখাতে চাও সেভাবে লেখো। শেয়ার করার আগ পর্যন্ত বদলানো যাবে।")
            : t("The name is locked once the certificate is shared.", "শেয়ার করার পর নাম আর বদলানো যায় না।")}</div>
          {canRename && (
            <button type="button" className="btn" disabled={update.isPending || name.trim().length < 2 || name.trim() === c.holderName}
              onClick={() => update.mutate({ holderName: name.trim() }, { onSuccess: () => { setMore(false); toast({ title: t("Name updated", "নাম বদলানো হয়েছে"), icon: "check" }); }, onError: () => toast({ title: say("error.save_failed").title, icon: "x" }) })}>
              {t("Save name", "নাম সেভ করো")}</button>
          )}
        </div>
        <div className="list">
          <a href={`/v/${c.code}`} target="_blank" rel="noopener" className="li"><Icon name="globe" size={20} /><span className="grow h3" style={{ fontSize: 15 }}>{t("Open public page", "পাবলিক পেজ খোলো")}</span><Icon name="right" size={16} color="var(--ink-3)" /></a>
          {c.missionSlug && <Link href={`/missions/${c.missionSlug}`} className="li"><Icon name="flag" size={20} /><span className="grow h3" style={{ fontSize: 15 }}>{t("Mission details", "মিশনের বিস্তারিত")}</span><Icon name="right" size={16} color="var(--ink-3)" /></Link>}
        </div>
      </Sheet>
    </div>
  );
}

function Page({ id }: { id: string }) {
  return <Suspense fallback={<div className="page"><Loading /></div>}><Cert id={id} /></Suspense>;
}

export default function CertificatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Page id={id} />;
}
