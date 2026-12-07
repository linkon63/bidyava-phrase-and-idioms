"use client";
/* 25 Exam result — score ring, pass/fail, rank, XP, by-difficulty; links to review & leaderboard. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect } from "react";
import { Confetti, Progress, Ring } from "@/components/art";
import { Icon } from "@/components/icon";
import { BackBtn, ErrorState, Loading, useToast } from "@/components/kit";
import { Stat } from "@/components/exam";
import { bnCls } from "@/components/learn";
import { DIFF_LABEL, mmss, useI18n } from "@/lib/i18n";
import { useAttempt } from "@/lib/api/hooks";

export default function Result({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, n, say } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const q = useAttempt(id);
  const a = q.data;
  useEffect(() => { if (a?.status === "IN_PROGRESS") router.replace(`/exams/attempt/${id}`); }, [a, id, router]);

  const top = (
    <div className="topbar">
      <BackBtn icon="x" flat href={a ? `/exams/${a.exam.slug}` : "/exams"} />
      <div className="title">{t("Result", "ফলাফল")}</div>
      <button type="button" className="iconbtn" aria-label={t("Share", "শেয়ার")} onClick={async () => {
        if (!a?.result) return;
        const text = `I scored ${a.result.percentage}% on “${a.exam.titleEn}” on Bidyava: Phrases and Idioms.`;
        const url = `${location.origin}/exams/${a.exam.slug}`;
        try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); toast({ title: t("Copied", "কপি হয়েছে") }); } } catch { /* cancelled */ }
      }}><Icon name="share" size={18} /></button>
    </div>
  );
  if (q.isError) return <div className="sessionwrap">{top}<div className="content"><ErrorState error={q.error} retry={() => q.refetch()} /></div></div>;
  if (!a || !a.result) return <div className="sessionwrap">{top}<div className="content"><Loading /></div></div>;
  const r = a.result;
  const pct = Math.round(r.percentage);
  const title = t(a.exam.titleEn, a.exam.titleBn);
  const msg = r.passed ? say("exam.passed", { score: pct }) : say("exam.failed", { score: pct, pass: a.exam.passPercent });
  const mt = r.missionTask;
  return (
    <div className="sessionwrap">
      {top}
      <div className="content" style={{ gap: 16 }}>
        <section className={`hero${r.passed ? "" : " accent"}`} style={{ textAlign: "center", padding: "24px 18px" }}>
          <div className="deco" />
          {r.passed && <Confetti />}
          <div className="col g10" style={{ alignItems: "center", position: "relative" }}>
            <div style={{ ["--track" as string]: "rgba(255,255,255,.2)" }}>
              <Ring pct={pct} size={120} color={r.passed ? "var(--accent)" : "#fff"}>
                <div style={{ color: "var(--ink)" }}><span style={{ fontSize: 26 }}>{n(r.score)}</span><span style={{ fontSize: 15, color: "var(--ink-3)" }}>/{n(r.totalMarks)}</span></div>
              </Ring>
            </div>
            <span className="tag glass">{r.passed ? t(`✓ PASSED · ${pct}%`, `✓ পাস · ${n(pct)}%`) : t(`NOT PASSED · ${pct}%`, `পাস হয়নি · ${n(pct)}%`)}</span>
            <div className={`h2${bnCls(title)}`}>{title}</div>
            <div style={{ fontSize: 13, opacity: 0.85 }}>{t(`Completed in ${mmss(r.durationSec)} · Attempt ${a.attemptNumber}`, `${n(mmss(r.durationSec))} মিনিটে শেষ · চেষ্টা ${n(a.attemptNumber)}`)}</div>
          </div>
        </section>
        <div className="center col g4">
          <div className="h3">{msg.title}</div>
          {msg.body && <div className="cap">{msg.body}</div>}
          {a.status === "EXPIRED" && <div className="cap">{say("exam.expired").body}</div>}
        </div>
        <div className="row g8">
          {r.rank ? <Stat v={`#${n(r.rank.position)}`} label={t(`of ${r.rank.of.toLocaleString("en-US")}`, `${n(r.rank.of.toLocaleString("en-US"))} জনের মধ্যে`)} color="var(--mix)" />
            : <Stat v={n(`${r.correctCount}/${a.questions.length}`)} label={t("correct", "ঠিক")} color="var(--mix)" />}
          <Stat v={`+${n(r.xpEarned)}`} label="XP" color="var(--accent-700)" />
          {r.rank ? <Stat v={t(`Top ${Math.max(1, 100 - r.rank.percentile)}%`, `সেরা ${n(Math.max(1, 100 - r.rank.percentile))}%`)} label={t("percentile", "পার্সেন্টাইল")} color="var(--ok)" />
            : <Stat v={`${n(pct)}%`} label={t("score", "স্কোর")} color="var(--ok)" />}
        </div>
        {r.byDifficulty.length > 0 && (
          <div className="card col g10">
            <div className="over">{t("By difficulty", "কঠিনতা অনুযায়ী")}</div>
            {r.byDifficulty.map((d) => {
              const p = (d.correct / Math.max(1, d.total)) * 100;
              return (
                <div key={d.difficulty} className="row g10">
                  <span className="cap" style={{ width: 92 }}>{t(...DIFF_LABEL[d.difficulty])}</span>
                  <div className="grow"><Progress pct={p} className={p < 60 ? "accent" : ""} /></div>
                  <b className="cap" style={{ color: "var(--ink)" }}>{n(`${d.correct}/${d.total}`)}</b>
                </div>
              );
            })}
          </div>
        )}
        {mt && (
          <Link href={mt.missionCompleted && mt.certificateId ? `/missions/complete?cert=${mt.certificateId}` : mt.dayCompleted ? "/missions/today?done=1" : "/missions/today"} className="card tint row g10 cardlink">
            <div className="sym brand"><Icon name="flag" size={16} color="#fff" sw={2.4} /></div>
            <div className="grow cap" style={{ color: "var(--brand-700)" }}><b>{mt.completed ? t("Mission task done", "মিশনের কাজ শেষ") : t("Mission task", "মিশনের কাজ")}</b>{mt.missionCompleted && ` · ${t("Mission complete!", "মিশন সম্পূর্ণ!")}`}</div>
            <Icon name="right" size={18} color="var(--brand)" />
          </Link>
        )}
      </div>
      <div className="bottom dock" style={{ flexDirection: "row" }}>
        <Link href={`/exams/attempt/${id}/review`} className="btn sec">{t("Review answers", "উত্তর দেখো")}</Link>
        <Link href={`/exams/leaderboard?exam=${a.exam.id}`} className="btn"><Icon name="trophy" size={18} /> {t("Leaderboard", "লিডারবোর্ড")}</Link>
      </div>
    </div>
  );
}
