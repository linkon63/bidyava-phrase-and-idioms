/** Exam result (design 25): score ring, pass/fail line, rank, XP, percentile, by difficulty. */
import { router, useLocalSearchParams } from "expo-router";
import { Share, View } from "react-native";
import { Q, mmss } from "../../../../components/blocks";
import { Button, Card, Hero, IconBtn, Progress, Ring, Screen, TopBar, Txt } from "../../../../components/ui";
import { useAttempt } from "../../../../lib/api/hooks";
import type { ExamAttemptResponse } from "../../../../lib/api/types";
import { useT } from "../../../../lib/app";
import { grouped } from "../../../../lib/format";
import { C, num, ratio } from "../../../../lib/theme";

const DIFF: Record<string, [string, string]> = { BEGINNER: ["Beginner", "নতুন"], INTERMEDIATE: ["Intermediate", "মাঝারি"], ADVANCED: ["Advanced", "দক্ষ"] };

function Body({ a }: { a: ExamAttemptResponse }) {
  const { t, n, say, pick } = useT();
  const r = a.result!;
  const pct = Math.round(num(r.percentage));
  const m = r.passed ? say("exam.passed", { score: pct }) : say("exam.failed", { score: pct, pass: a.exam?.passPercent ?? 60 });
  const byDifficulty = r.byDifficulty ?? [];
  return (
    <>
      <Hero grad="brand" style={{ alignItems: "center", paddingVertical: 24 }}>
        <Ring value={ratio(r.score, r.totalMarks)} size={128} thick={8} color={r.passed ? C.accent : "#FFB4AE"} track="rgba(255,255,255,.18)">
          <Txt size={34} w="700" tabular fit={0.6} style={{ maxWidth: 104 }}>
            {n(r.score)}
            <Txt size={16} color={C.ink3}>
              /{n(r.totalMarks)}
            </Txt>
          </Txt>
        </Ring>
        <View style={{ backgroundColor: "rgba(255,255,255,.2)", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4, marginTop: 6 }}>
          <Txt size={14} w="600" color="#fff" center>
            {m.title}
          </Txt>
        </View>
        <Txt size={22} w="700" color="#fff" center>
          {pick(a.exam)}
        </Txt>
        <Txt size={14} color="rgba(255,255,255,.85)" center tabular>
          {t(`Finished in ${mmss(r.durationSec)} · attempt ${a.attemptNumber}`, `${n(mmss(r.durationSec))}-এ শেষ · চেষ্টা ${n(a.attemptNumber)}`)}
        </Txt>
      </Hero>
      {m.body ? (
        <Txt v="cap" center>
          {m.body}
        </Txt>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Card style={{ flex: 1, minWidth: 0, alignItems: "center" }} gap={2} pad={12}>
          <Txt size={24} w="700" color={C.mix} fit tabular center>
            {r.rank ? `#${n(r.rank.position)}` : "—"}
          </Txt>
          <Txt size={12.5} color={C.ink3} center lines={2}>
            {r.rank ? t(`of ${grouped(r.rank.of)}`, `${n(grouped(r.rank.of))} জনের মধ্যে`) : t("rank", "র‍্যাংক")}
          </Txt>
        </Card>
        <Card style={{ flex: 1, minWidth: 0, alignItems: "center" }} gap={2} pad={12}>
          <Txt size={24} w="700" color={C.accent700} fit tabular center>
            +{n(r.xpEarned ?? 0)}
          </Txt>
          <Txt size={12.5} color={C.ink3}>
            XP
          </Txt>
        </Card>
        <Card style={{ flex: 1, minWidth: 0, alignItems: "center" }} gap={2} pad={12}>
          <Txt size={24} w="700" color={C.ok} fit tabular center>
            {r.rank ? `${n(Math.max(1, 100 - num(r.rank.percentile)))}%` : `${n(pct)}%`}
          </Txt>
          <Txt size={12.5} color={C.ink3} center lines={1}>
            {r.rank ? t("top percentile", "সেরাদের মধ্যে") : t("score", "স্কোর")}
          </Txt>
        </Card>
      </View>
      {byDifficulty.length ? (
        <Card pad={18} gap={12}>
          <Txt size={15} w="600" color={C.ink3}>
            {t("By difficulty", "কঠিনতা অনুযায়ী")}
          </Txt>
          {byDifficulty.map((d) => {
            const v = ratio(d.correct, d.total);
            return (
              <View key={d.difficulty} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Txt size={14} color={C.ink3} style={{ width: 84 }} lines={1}>
                  {t(...(DIFF[d.difficulty] ?? DIFF.INTERMEDIATE))}
                </Txt>
                <Progress value={v} color={v >= 0.7 ? C.brand : C.accent} style={{ flex: 1 }} />
                <Txt size={14} w="700" style={{ minWidth: 48, textAlign: "right" }} tabular>
                  {n(d.correct)}/{n(d.total)}
                </Txt>
              </View>
            );
          })}
        </Card>
      ) : null}
      {r.missionTask?.completed ? (
        <Card kind="mint">
          <Txt size={15} w="600" color={C.brand}>
            {t("Mission task done", "মিশনের কাজ শেষ")}
          </Txt>
        </Card>
      ) : null}
    </>
  );
}

export default function ExamResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const q = useAttempt(id);
  const a = q.data;
  return (
    <Screen
      top={
        <TopBar
          title={t("Result", "ফলাফল")}
          left={<IconBtn icon="x" flat label="close" onPress={() => (a?.exam?.slug ? router.replace(`/exam/${a.exam.slug}`) : router.canGoBack() ? router.back() : router.replace("/exams"))} />}
          right={
            a?.result ? (
              <IconBtn
                icon="upload"
                label="share"
                onPress={() => Share.share({ message: `I scored ${a.result!.score}/${a.result!.totalMarks} on "${a.exam.titleEn}" on Bidyava: Phrases and Idioms.` })}
              />
            ) : null
          }
        />
      }
      bottom={
        a?.result ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            <Button v="sec" icon="check" title={t("Check answers", "উত্তর মিলিয়ে দেখো")} style={{ flexGrow: 1, flexBasis: 170 }} onPress={() => router.push({ pathname: "/exam/review/[id]", params: { id: a.id } })} />
            <Button icon="trophy" title={t("Leaderboard", "লিডারবোর্ড")} style={{ flexGrow: 1, flexBasis: 170 }} onPress={() => router.push({ pathname: "/leaderboard", params: { exam: a.exam.id } })} />
          </View>
        ) : null
      }
    >
      <Q q={q}>{(d) => (d.result ? <Body a={d} /> : null)}</Q>
    </Screen>
  );
}

/** friendly Bangla retry screen when this route throws (one bad field never takes down the app) */
export { ErrorBoundary } from "../../../../components/ErrorScreen";
