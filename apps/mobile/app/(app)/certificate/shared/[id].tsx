/** Shared (design 35c): celebration, add-to-LinkedIn-profile card, Facebook follow-up. */
import { router, useLocalSearchParams } from "expo-router";
import { Linking, useWindowDimensions, View } from "react-native";
import { Q } from "../../../../components/blocks";
import { CheckBadge, Confetti } from "../../../../components/art";
import { Certificate, FacebookLogo, LinkedInLogo } from "../../../../components/Certificate";
import { Icon } from "../../../../components/Icon";
import { Button, Card, Grad, LogoMark, Screen, Txt } from "../../../../components/ui";
import { useCertificate, useLogShare, useShareLinks } from "../../../../lib/api/hooks";
import type { CertificateResponse } from "../../../../lib/api/types";
import { useT } from "../../../../lib/app";
import { C } from "../../../../lib/theme";

function Body({ c }: { c: CertificateResponse }) {
  const { t, say } = useT();
  const { width } = useWindowDimensions();
  const links = useShareLinks(c.id);
  const log = useLogShare();
  const m = say("share.done");
  const w = Math.min(width, 520) - 32;
  const issued = new Date(c.issuedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  return (
    <>
      <Grad colors={["#DDF4EA", "#E3EEFF"]} angle={135} style={{ borderRadius: 28, height: w * 0.56, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <Confetti />
        <View style={{ transform: [{ rotate: "-5deg" }], shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 8 }}>
          <Certificate data={c} width={w * 0.7} id="shared" />
        </View>
        <View style={{ position: "absolute", right: w * 0.12, bottom: w * 0.1 }}>
          <CheckBadge size={70} />
        </View>
      </Grad>
      <Txt size={28} w="700" center style={{ marginTop: 6 }}>
        {m.title}
      </Txt>
      {m.body ? (
        <Txt size={15.5} color={C.ink2} center>
          {m.body}
        </Txt>
      ) : null}
      <Card pad={18} gap={14} style={{ marginTop: 6 }}>
        <View style={{ flexDirection: "row", gap: 14 }}>
          <LinkedInLogo size={46} color={C.li} bg="#fff" />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt size={18} w="700">
              {t("Keep it on your profile too", "প্রোফাইলেও রেখে দাও")}
            </Txt>
            <Txt size={14} color={C.ink3}>
              {t(
                "It goes under Licenses & certifications — name, ID and verify link already filled in.",
                "Licenses & certifications অংশে বসে যাবে — নাম, আইডি আর যাচাই লিংক আগে থেকেই ভরা থাকবে।",
              )}
            </Txt>
          </View>
        </View>
        <View style={{ backgroundColor: C.surface2, borderRadius: 16, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Grad name="brand" style={{ width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" }}>
            <LogoMark size={30} />
          </Grad>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt size={16} w="700" lines={2}>
              {c.missionTitle}
            </Txt>
            <Txt size={13.5} color={C.ink2}>
              Bidyava: Phrases and Idioms · Issued {issued}
            </Txt>
            <Txt size={13} color={C.ink3}>
              Credential ID {c.code}
            </Txt>
          </View>
        </View>
        <Button
          v="li"
          title={t("Add to LinkedIn profile", "LinkedIn প্রোফাইলে যোগ করো")}
          disabled={!links.data}
          onPress={() => {
            log.mutate({ id: c.id, body: { target: "LINKEDIN_PROFILE" } });
            if (links.data) void Linking.openURL(links.data.linkedinAddToProfile);
          }}
        />
      </Card>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 }}>
        <Icon name="eye" size={18} color={C.ink3} />
        <Txt size={14} color={C.ink3} style={{ flexShrink: 1 }}>
          {t("We’ll let you know when someone opens the link", "লিংকটা কেউ খুললে তোমাকে জানাবো")}
        </Txt>
      </View>
    </>
  );
}

export default function Shared() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const q = useCertificate(id);
  const done = () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/certificate/[id]", params: { id } }));
  return (
    <Screen
      top={
        <View style={{ height: 52, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", paddingHorizontal: 20 }}>
          <Button sm v="tinted" height={40} title={t("Done", "হয়ে গেছে")} onPress={done} />
        </View>
      }
      bottom={
        <Button
          v="sec"
          title={t("Share on Facebook too", "Facebook-এও শেয়ার করো")}
          leading={<FacebookLogo size={24} color={C.fb} bg="#fff" />}
          fg={C.ink}
          onPress={() => router.replace({ pathname: "/certificate/[id]", params: { id, sheet: "facebook" } })}
        />
      }
    >
      <Q q={q}>{(c) => <Body c={c} />}</Q>
    </Screen>
  );
}

/** friendly Bangla retry screen when this route throws (one bad field never takes down the app) */
export { ErrorBoundary } from "../../../../components/ErrorScreen";
