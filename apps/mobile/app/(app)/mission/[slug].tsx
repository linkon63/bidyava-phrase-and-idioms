/** Mission detail (design 29): hero, facts, rewards, day plan, grace rule, join / continue / restart. */
import { router, useLocalSearchParams } from "expo-router";
import { Share, View } from "react-native";
import { Q, missionIcon, useCompact } from "../../../components/blocks";
import { Icon, type IconName } from "../../../components/Icon";
import { useToast } from "../../../components/toast";
import { Button, Card, Hero, IconBtn, Screen, Sym, TopBar, Txt } from "../../../components/ui";
import { useJoinMission, useLeaveMission, useMission } from "../../../lib/api/hooks";
import type { MissionDetail } from "../../../lib/api/types";
import { useT } from "../../../lib/app";
import { C, trackColorOf } from "../../../lib/theme";

type Day = MissionDetail["days"][number];

/** consecutive days with the same theme (digits ignored) collapse into one row: "D1–3" */
function groupDays(days: Day[]) {
  const key = (d: Day) => (d.titleEn ?? "").replace(/\d+/g, "").trim();
  const out: { from: Day; to: Day }[] = [];
  for (const d of days ?? []) {
    const last = out[out.length - 1];
    if (last && key(last.to) === key(d) && (last.to.tasks?.length ?? 0) === (d.tasks?.length ?? 0)) last.to = d;
    else out.push({ from: d, to: d });
  }
  return out;
}

function Fact({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <Card style={{ flex: 1, minWidth: 0 }} pad={12} gap={6}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Icon name={icon} size={15} color={C.ink3} />
        <Txt size={13} color={C.ink3} lines={1} style={{ flexShrink: 1 }}>
          {label}
        </Txt>
      </View>
      <Txt size={18} w="700" fit tabular>
        {value}
      </Txt>
    </Card>
  );
}

function Body({ m }: { m: MissionDetail }) {
  const { t, n, pick, bn } = useT();
  const k = useCompact();
  const tc = trackColorOf(m.track);
  const perDay = m.days?.[0]?.tasks?.reduce((s, x) => s + (x.type === "EXAM" ? 0 : (x.targetCount ?? 0)), 0) ?? 10;
  const minutes = Math.max(5, Math.round(perDay * 0.5));
  const desc = bn ? m.descriptionBn : m.descriptionEn;
  return (
    <>
      <Hero grad={tc.grad} style={{ gap: 10 }}>
        <Sym icon={missionIcon(m.track)} glass size={64} iconSize={34} />
        <Txt size={28} w="700" color="#fff" style={{ letterSpacing: -0.5 }}>
          {pick(m)}
        </Txt>
        <Txt size={14} color="rgba(255,255,255,.88)">
          {t(`${k(m.joinedCount)} joined · ${m.completionRate}% finish`, `${k(m.joinedCount)} জন · ${n(m.completionRate)}% শেষ করে`)}
        </Txt>
      </Hero>
      {desc ? (
        <Txt v="body" color={C.ink2}>
          {desc}
        </Txt>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Fact icon="calendar" label={t("Length", "কতগুলো")} value={t(`${m.durationDays} days`, `${n(m.durationDays)} দিন`)} />
        <Fact icon="clock" label={t("Per day", "প্রতিদিন")} value={t(`~${minutes} min`, `~${n(minutes)} মিনিট`)} />
        <Fact icon="layers" label={t("Items", "আইটেম")} value={n(m.track === "MIXED" ? Math.round((m.itemCount ?? 0) / 2) : (m.itemCount ?? 0))} />
      </View>
      <Card pad={18} gap={12}>
        <Txt size={15} w="600" color={C.ink3}>
          {t("Rewards", "পুরস্কার")}
        </Txt>
        {m.badge ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Sym icon="award" grad="orange" size={32} />
            <Txt size={16} style={{ flex: 1, minWidth: 0 }}>
              {t(`“${m.badge.nameEn}” badge`, `“${m.badge.nameBn}” ব্যাজ`)}
            </Txt>
          </View>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Sym icon="file" grad="blue" size={32} />
          <Txt size={16} style={{ flex: 1, minWidth: 0 }}>
            {t("A certificate you can share", "শেয়ার করার মতো সার্টিফিকেট")}
          </Txt>
          <View style={{ backgroundColor: C.accent50, borderRadius: 14, paddingHorizontal: 10, height: 28, justifyContent: "center" }}>
            <Txt size={13.5} w="700" color={C.accent700}>
              +{n(m.xpReward)} XP
            </Txt>
          </View>
        </View>
      </Card>
      <Card pad={0} gap={0}>
        {groupDays(m.days).map((g, i) => {
          const range = g.from === g.to ? `D${n(g.from.dayNumber)}` : `D${n(g.from.dayNumber)}–${n(g.to.dayNumber)}`;
          const tasks = g.from.tasks ?? [];
          const learn = tasks.find((x) => x.type === "LEARN_ITEMS");
          const exam = tasks.find((x) => x.type === "EXAM");
          const title = g.from === g.to ? pick(g.from) : pick(g.from).replace(/[\d০-৯]+/g, "").trim() || pick(g.from);
          const sub = learn
            ? t(`${learn.targetCount} a day`, `দিনে ${n(learn.targetCount)}টা`)
            : exam
              ? pick(exam)
              : tasks.map((x) => pick(x)).join(" · ");
          return (
            <View key={g.from.dayNumber} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingRight: 16, marginLeft: 16, borderTopWidth: i ? 0.5 : 0, borderColor: C.sep }}>
              <View style={{ minWidth: 46, height: 30, borderRadius: 15, backgroundColor: C.surface2, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 }}>
                <Txt size={13} w="600" color={C.ink2} lines={1} tabular>
                  {range}
                </Txt>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt size={16.5} w="600">
                  {title}
                </Txt>
                <Txt size={14} color={C.ink3} lines={1}>
                  {sub}
                </Txt>
              </View>
            </View>
          );
        })}
      </Card>
      <Txt v="cap" color={C.ink3} style={{ paddingHorizontal: 4 }}>
        {t(
          `Missed a day? No worries — you get ${m.graceDays} grace days. Miss more and the mission starts over.`,
          `কোনো দিন মিস হলে চিন্তা নেই — পাবে ${n(m.graceDays)}টা ছাড়ের দিন। এর বেশি মিস হলে মিশন নতুন করে শুরু।`,
        )}
      </Txt>
    </>
  );
}

function Cta({ m }: { m: MissionDetail }) {
  const { t, say } = useT();
  const toast = useToast();
  const join = useJoinMission();
  const leave = useLeaveMission();
  const run = m.myRun;
  if (run?.status === "ACTIVE")
    return <Button icon="play" title={t("Continue mission", "মিশন চালিয়ে যাও")} onPress={() => router.push({ pathname: "/mission/today/[id]", params: { id: run.userMissionId } })} />;
  if (run?.status === "COMPLETED")
    return <Button icon="award" title={t("See certificate", "সার্টিফিকেট দেখো")} onPress={() => router.push({ pathname: "/mission/complete/[id]", params: { id: run.userMissionId } })} />;
  if (run)
    return (
      <Button
        icon="rotate"
        loading={leave.isPending}
        title={t("Start again", "আবার শুরু করো")}
        onPress={() => leave.mutate({ id: run.userMissionId, restart: true }, { onSuccess: (r) => router.push({ pathname: "/mission/today/[id]", params: { id: r.id } }) })}
      />
    );
  return (
    <Button
      loading={join.isPending}
      title={t("Join mission — free", "মিশনে যোগ দাও — ফ্রি")}
      onPress={() =>
        join.mutate(m.id, {
          onSuccess: (r) => {
            toast(say("mission.joined").title, { icon: "flag" });
            router.push({ pathname: "/mission/today/[id]", params: { id: r.id } });
          },
        })
      }
    />
  );
}

export default function MissionScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const q = useMission(slug);
  const m = q.data;
  return (
    <Screen
      top={
        <TopBar
          right={
            m ? (
              <IconBtn icon="upload" label="share" onPress={() => Share.share({ message: `Join me on the "${m.titleEn}" mission on Bidyava: Phrases and Idioms — ${m.durationDays} days, free.` })} />
            ) : null
          }
        />
      }
      bottom={m ? <Cta m={m} /> : null}
    >
      <Q q={q}>{(d) => <Body m={d} />}</Q>
    </Screen>
  );
}


/** friendly Bangla retry screen when this route throws (one bad field never takes down the app) */
export { ErrorBoundary } from "../../../components/ErrorScreen";
