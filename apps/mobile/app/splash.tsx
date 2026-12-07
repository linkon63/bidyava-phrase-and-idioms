/** Splash (design 01). Also rendered by `/` while the session is restored. */
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Grad, LogoMark, Txt } from "../components/ui";
import { useT } from "../lib/app";
import { shadow } from "../lib/theme";

export function SplashView() {
  const ins = useSafeAreaInsets();
  const { t } = useT();
  return (
    <Grad colors={["#0F7D66", "#0C5E57", "#11475C"]} angle={170} style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingTop: ins.top }}>
      <View style={{ alignItems: "center", gap: 14 }}>
        <View style={[{ borderRadius: 32 }, shadow.float]}>
          <LogoMark size={104} />
        </View>
        <Txt size={34} w="700" color="#fff" style={{ marginTop: 18, letterSpacing: -0.8 }}>
          Bidyava
        </Txt>
        <Txt size={20} w="600" color="#fff">
          Phrases and Idioms
        </Txt>
        <Txt size={17} color="rgba(255,255,255,.85)">
          {t("Idioms & bagdhara — a little every day", "ইডিয়ম ও বাগধারা — প্রতিদিন একটু করে")}
        </Txt>
      </View>
      <Txt size={14} w="500" color="rgba(255,255,255,.7)" style={{ position: "absolute", bottom: ins.bottom + 40 }}>
        {t("English · Bangla · Mixed", "ইংলিশ · বাংলা · মিক্সড")}
      </Txt>
    </Grad>
  );
}

export default function Splash() {
  return <SplashView />;
}

/** friendly Bangla retry screen when this route throws (one bad field never takes down the app) */
export { ErrorBoundary } from "../components/ErrorScreen";
