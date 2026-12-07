/** Item detail (design 12): meanings, examples, cross-language equivalent, bookmark, mark learned. */
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, Share, View } from "react-native";
import { Q, StatusTag, langTag } from "../../../components/blocks";
import { Icon } from "../../../components/Icon";
import { useToast } from "../../../components/toast";
import { Button, Card, Divider, IconBtn, Screen, Tag, TopBar, Txt } from "../../../components/ui";
import { useBookmark, useItem, useMarkLearned } from "../../../lib/api/hooks";
import type { ItemDetail } from "../../../lib/api/types";
import { useT } from "../../../lib/app";
import { speak } from "../../../lib/speak";
import { C, shadow } from "../../../lib/theme";

const TYPE: Record<string, [string, string]> = { IDIOM: ["Idiom", "ইডিয়ম"], PHRASE: ["Phrase", "ফ্রেজ"], PROVERB: ["Proverb", "প্রবাদ"] };

/** sentence with the item's words highlighted */
function Highlight({ sentence: raw, needle: rawNeedle }: { sentence: string | null | undefined; needle: string | null | undefined }) {
  const sentence = raw ?? "";
  const needle = rawNeedle ?? "";
  const i = needle ? sentence.toLowerCase().indexOf(needle.toLowerCase()) : -1;
  if (i < 0) return <Txt size={17} lh={1.5}>{sentence}</Txt>;
  return (
    <Txt size={17} lh={1.5}>
      {sentence.slice(0, i)}
      <Txt size={17} w="700" color={C.brand}>
        {sentence.slice(i, i + needle.length)}
      </Txt>
      {sentence.slice(i + needle.length)}
    </Txt>
  );
}

function Body({ it }: { it: ItemDetail }) {
  const { t } = useT();
  const toast = useToast();
  const learned = useMarkLearned();
  const status = it.progressDetail?.status ?? it.progress?.status ?? "NEW";
  const isLearned = status !== "NEW";
  return (
    <>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {langTag(it.lang, t)}
        <Tag label={t(...(TYPE[it.type] ?? TYPE.IDIOM))} />
        <StatusTag status={status} />
      </View>
      <Txt size={it.text && it.text.length > 24 ? 28 : 34} w="700" style={{ letterSpacing: -0.8 }}>
        {it.text}
      </Txt>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable
          onPress={() => speak(it.text, it.lang)}
          accessibilityRole="button"
          accessibilityLabel="Play pronunciation"
          style={[{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" }, shadow.soft]}
        >
          <Icon name="volume" size={24} color="#fff" />
        </Pressable>
        {it.pronunciation ? (
          <Txt size={16} color={C.ink3} style={{ flex: 1, minWidth: 0 }}>
            {it.pronunciation}
          </Txt>
        ) : null}
      </View>

      <Card pad={16} gap={6}>
        <Txt size={14} color={C.ink3}>
          {t("Bangla meaning", "বাংলা অর্থ")}
        </Txt>
        <Txt size={18} w="600">
          {it.meaningBn}
        </Txt>
        <Divider style={{ marginVertical: 8 }} />
        <Txt size={14} color={C.ink3}>
          {t("English meaning", "ইংলিশ অর্থ")}
        </Txt>
        <Txt size={18} w="600">
          {it.meaningEn}
        </Txt>
      </Card>

      {it.explanation || it.origin ? (
        <Card pad={16} gap={6}>
          <Txt size={14} color={C.ink3}>
            {t("Note", "ব্যাখ্যা")}
          </Txt>
          {it.explanation ? <Txt size={16} lh={1.5}>{it.explanation}</Txt> : null}
          {it.origin ? (
            <Txt size={14} color={C.ink2} lh={1.5}>
              {it.origin}
            </Txt>
          ) : null}
        </Card>
      ) : null}

      {it.examples?.length ? (
        <Card pad={16} gap={8}>
          <Txt size={14} color={C.ink3}>
            {t("Example", "উদাহরণ")}
          </Txt>
          {it.examples.map((ex, i) => (
            <View key={ex.id} style={{ gap: 4, marginTop: i ? 8 : 0 }}>
              <Highlight sentence={ex.sentence} needle={it.text} />
              {ex.translation ? (
                <Txt size={14} color={C.ink3} lh={1.45}>
                  {ex.translation}
                </Txt>
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}

      {(it.equivalents ?? []).map((eq) => (
        <Card key={eq.id} kind="mint" pad={16} gap={2} onPress={() => router.push(`/item/${eq.slug}`)} style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Txt size={14} w="600" color={C.brand}>
              {eq.lang === "BN" ? t("Same in Bangla", "বাংলায় একই রকম") : t("Same in English", "ইংলিশে একই রকম")}
            </Txt>
            <Txt size={19} w="700">
              {eq.text}
            </Txt>
            {eq.note ? <Txt v="cap">{eq.note}</Txt> : null}
          </View>
          <Icon name="right" size={20} color={C.brand} />
        </Card>
      ))}

      <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
        <Button
          v="sec"
          icon="zap"
          title={t("Practice", "প্র্যাকটিস")}
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: "/practice/session", params: { mode: "QUIZ", ...(it.category ? { category: it.category.slug } : {}) } })}
        />
        <Button
          icon="check"
          title={isLearned ? t("Learned", "শেখা হয়েছে") : t("Got it", "শিখে ফেলেছি")}
          v={isLearned ? "tinted" : "primary"}
          style={{ flex: 1 }}
          loading={learned.isPending}
          onPress={() =>
            learned.mutate(
              { id: it.id, learned: !isLearned },
              { onSuccess: () => toast(isLearned ? t("Moved back to learning", "আবার শেখার তালিকায়") : t("Added to your review list", "রিভিউয়ের তালিকায় যোগ হলো"), { icon: "check" }) },
            )
          }
        />
      </View>
    </>
  );
}

export default function ItemScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const q = useItem(slug);
  const bm = useBookmark();
  const it = q.data;
  const saved = !!(it?.progressDetail?.bookmarked ?? it?.progress?.bookmarked);
  return (
    <Screen
      top={
        <TopBar
          right={
            it ? (
              <>
                <IconBtn icon="bookmark" label={saved ? "Remove bookmark" : "Bookmark"} color={saved ? C.brand : C.ink} onPress={() => bm.mutate({ id: it.id, bookmarked: !saved })} />
                <IconBtn
                  icon="upload"
                  label="share"
                  onPress={() => Share.share({ message: `${it.text} — ${it.meaningEn}${it.examples?.[0] ? `\n"${it.examples[0].sentence}"` : ""}\n\nBidyava: Phrases and Idioms` })}
                />
              </>
            ) : null
          }
        />
      }
    >
      <Q q={q}>{(d) => <Body it={d} />}</Q>
    </Screen>
  );
}

/** friendly Bangla retry screen when this route throws (one bad field never takes down the app) */
export { ErrorBoundary } from "../../../components/ErrorScreen";
