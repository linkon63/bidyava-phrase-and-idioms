/**
 * Animated illustrations ported from design/src/anim.py (react-native-svg + Reanimated).
 * Rule: the resting state is the final frame; with Reduce Motion on nothing moves.
 */
import { useEffect, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import type { LevelKey } from "../lib/theme";

let gid = 0;
const useId = (p: string) => `${p}${++gid}`;

/** 0→1 loop; null when reduced motion. */
function useLoop(duration: number, delay = 0) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.ease) }), -1, false));
  }, [reduce, duration, delay, t]);
  return t;
}

/** gentle float (floatY 0 → -6 → 0) */
function Float({ children, style, amp = 6, duration = 3200 }: { children: ReactNode; style?: StyleProp<ViewStyle>; amp?: number; duration?: number }) {
  const t = useLoop(duration);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -amp * Math.sin(t.value * Math.PI) }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** pop in once (scale .4 → 1.08 → 1) */
function Pop({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(reduce ? 1 : 0.4);
  const o = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    s.value = withDelay(delay, withSpring(1, { damping: 9, stiffness: 160 }));
    o.value = withDelay(delay, withTiming(1, { duration: 200 }));
  }, [reduce, delay, s, o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ scale: s.value }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

function Twinkle({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const t = useLoop(2400, delay);
  const a = useAnimatedStyle(() => {
    const k = Math.sin(t.value * Math.PI);
    return { opacity: 1 - 0.7 * k, transform: [{ scale: 1 - 0.6 * k }] };
  });
  return <Animated.View style={[{ position: "absolute" }, style, a]}>{children}</Animated.View>;
}

const star4d = (cx: number, cy: number, r: number) => {
  const k = r * 0.28;
  return `M${cx} ${cy - r}Q${cx + k} ${cy - k} ${cx + r} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + r}Q${cx - k} ${cy + k} ${cx - r} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - r}Z`;
};

/** four-point sparkle placed in a viewBox coordinate system scaled to `scale` */
function Star({ x, y, r, color, scale, delay }: { x: number; y: number; r: number; color: string; scale: number; delay?: number }) {
  const s = r * 2 * scale;
  return (
    <Twinkle delay={delay} style={{ left: (x - r) * scale, top: (y - r) * scale, width: s, height: s }}>
      <Svg width={s} height={s} viewBox={`${x - r} ${y - r} ${r * 2} ${r * 2}`}>
        <Path d={star4d(x, y, r)} fill={color} />
      </Svg>
    </Twinkle>
  );
}

// ---------------------------------------------------------------------------------------------

export function Flame({ size = 24 }: { size?: number }) {
  const t = useLoop(1400);
  const a = useAnimatedStyle(() => {
    const k = Math.sin(t.value * Math.PI * 2);
    return { transform: [{ scaleX: 1 - 0.03 * k }, { scaleY: 1 + 0.05 * k }] };
  });
  const id = useId("fl");
  return (
    <Animated.View style={[{ width: size, height: size }, a]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs>
          <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor="#FF3B30" />
            <Stop offset="0.55" stopColor="#FF8A00" />
            <Stop offset="1" stopColor="#FFB340" />
          </LinearGradient>
        </Defs>
        <Path fill={`url(#${id})`} d="M12 1.5c.6 3.1 2.6 4.9 4.3 6.7 1.7 1.8 2.9 3.9 2.9 6.6a7.2 7.2 0 1 1-14.4 0c0-2.1.9-3.8 2.1-5 .2 1.7 1.2 2.9 2.6 3.3C9.1 10.1 10 5.6 12 1.5z" />
        <Path fill="#FFE36E" d="M12 11.6c.3 1.5 1.3 2.4 2 3.3.6.8 1 1.6 1 2.5a3 3 0 1 1-6 0c0-1.2.6-2.2 1.4-2.9.1.8.6 1.4 1.3 1.5-.2-1.5 0-3 .3-4.4z" />
      </Svg>
    </Animated.View>
  );
}

export function CheckBadge({ size = 64, color = "#34C759" }: { size?: number; color?: string }) {
  const id = useId("ck");
  const rays: [number, number][] = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]];
  return (
    <View style={{ width: size, height: size }}>
      <Pop style={{ position: "absolute", width: size, height: size }} delay={80}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <G stroke={color} strokeWidth={3} strokeLinecap="round" opacity={0.55}>
            {rays.map(([c, s], i) => (
              <Line key={i} x1={32 + 25 * c} y1={32 + 25 * s} x2={32 + 30 * c} y2={32 + 30 * s} />
            ))}
          </G>
        </Svg>
      </Pop>
      <Pop style={{ position: "absolute", width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#5BE27F" />
              <Stop offset="1" stopColor={color} />
            </LinearGradient>
          </Defs>
          <Circle cx="32" cy="32" r="20" fill={`url(#${id})`} />
          <Path d="M23 32.5l6 6 12-13" fill="none" stroke="#fff" strokeWidth={4.2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pop>
    </View>
  );
}

export function XBadge({ size = 64 }: { size?: number }) {
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    x.value = withSequence(withTiming(-6, { duration: 80 }), withTiming(6, { duration: 80 }), withTiming(-4, { duration: 80 }), withTiming(3, { duration: 80 }), withTiming(0, { duration: 80 }));
  }, [reduce, x]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const id = useId("xb");
  return (
    <Animated.View style={[{ width: size, height: size }, a]}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FF7A70" />
            <Stop offset="1" stopColor="#FF3B30" />
          </LinearGradient>
        </Defs>
        <Circle cx="32" cy="32" r="22" fill={`url(#${id})`} />
        <Path d="M25 25l14 14M39 25 25 39" fill="none" stroke="#fff" strokeWidth={4.2} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

export function Bell({ size = 24, color = "#FF9500", dot = true }: { size?: number; color?: string; dot?: boolean }) {
  const t = useLoop(2600);
  const a = useAnimatedStyle(() => {
    const p = t.value;
    const deg = p < 0.6 ? 16 * Math.sin(p * Math.PI * 8) * (1 - p / 0.6) : 0;
    return { transform: [{ translateY: -size * 0.3 }, { rotate: `${deg}deg` }, { translateY: size * 0.3 }] };
  });
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[{ position: "absolute", width: size, height: size }, a]}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" fill={color} stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
          <Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      {dot ? (
        <Svg width={size} height={size} viewBox="0 0 24 24" style={{ position: "absolute" }}>
          <Circle cx="18.5" cy="5" r="3.2" fill="#FF3B30" stroke="#fff" strokeWidth={1.4} />
        </Svg>
      ) : null}
    </View>
  );
}

export function WifiOff({ size = 96 }: { size?: number }) {
  const t = useLoop(2000);
  const a = useAnimatedStyle(() => ({ opacity: 0.9 * (1 - t.value) * 0.3 + 0.05, transform: [{ scale: 0.8 + 0.5 * t.value }] }));
  const k = size / 96;
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[{ position: "absolute", left: 10 * k, top: 10 * k, width: 76 * k, height: 76 * k, borderRadius: 38 * k, borderWidth: 2, borderColor: "#FF3B30" }, a]} />
      <Svg width={size} height={size} viewBox="0 0 96 96" style={{ position: "absolute" }}>
        <Circle cx="48" cy="48" r="30" fill="none" stroke="#FF3B30" strokeWidth={2} opacity={0.18} />
        <Circle cx="48" cy="48" r="38" fill="none" stroke="#FF3B30" strokeWidth={2} opacity={0.1} />
        <Circle cx="48" cy="48" r="26" fill="#FFEBEA" />
        <G transform="translate(34 34) scale(1.17)" fill="none" stroke="#FF3B30" strokeWidth={2.2} strokeLinecap="round">
          <Path d="M12 20h.01" />
          <Path d="M8.5 16.43a5 5 0 0 1 7 0" />
          <Path d="M2 8.82a15 15 0 0 1 4.17-2.65" />
          <Path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76" />
          <Path d="M16.85 11.25a10 10 0 0 1 2.22 1.68" />
          <Path d="M5 12.86a10 10 0 0 1 5.17-2.69" />
          <Path d="m2 2 20 20" />
        </G>
      </Svg>
    </View>
  );
}

type StarSpec = [number, number, number, string];
function ArtFrame({ size, vb, h, stars, children }: { size: number; vb: number; h?: number; stars: StarSpec[]; children: ReactNode }) {
  const k = size / vb;
  const height = (h ?? vb) * k;
  return (
    <View style={{ width: size, height }}>
      <Float style={{ position: "absolute", width: size, height }}>{children}</Float>
      {stars.map(([x, y, r, c], i) => (
        <Star key={i} x={x} y={y} r={r} color={c} scale={k} delay={i * 600} />
      ))}
    </View>
  );
}

export function Envelope({ size = 150 }: { size?: number }) {
  const id = useId("en");
  return (
    <ArtFrame size={size} vb={150} h={120} stars={[[16, 30, 7, "#FFD60A"], [136, 22, 9, "#FF9500"], [132, 92, 6, "#AF52DE"]]}>
      <Svg width={size} height={size * 0.8} viewBox="0 0 150 120">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3D9BFF" />
            <Stop offset="1" stopColor="#0064E0" />
          </LinearGradient>
        </Defs>
        <Path d="M25 52 75 18l50 34v52a8 8 0 0 1-8 8H33a8 8 0 0 1-8-8z" fill="#1F6FD6" />
        <Rect x="40" y="26" width="70" height="62" rx="8" fill="#fff" />
        <Rect x="50" y="38" width="38" height="6" rx="3" fill="#CFE3FF" />
        <Rect x="50" y="50" width="50" height="6" rx="3" fill="#E3EFFF" />
        <Rect x="50" y="62" width="30" height="6" rx="3" fill="#E3EFFF" />
        <Path d="M25 56l50 30 50-30v48a8 8 0 0 1-8 8H33a8 8 0 0 1-8-8z" fill={`url(#${id})`} />
        <Path d="M25 112l42-34m58 34-42-34" stroke="#0057C2" strokeWidth={2} opacity={0.35} />
      </Svg>
    </ArtFrame>
  );
}

export function Padlock({ size = 120 }: { size?: number }) {
  const id = useId("pl");
  return (
    <ArtFrame size={size} vb={120} stars={[[18, 40, 8, "#FFD60A"], [102, 26, 6, "#FF9500"], [104, 96, 7, "#34C759"]]}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#19B38F" />
            <Stop offset="1" stopColor="#086E66" />
          </LinearGradient>
        </Defs>
        <Path d="M40 52V40a20 20 0 0 1 40 0v12" fill="none" stroke="#9AD9C6" strokeWidth={10} strokeLinecap="round" />
        <Rect x="26" y="50" width="68" height="54" rx="16" fill={`url(#${id})`} />
        <Circle cx="60" cy="72" r="7" fill="#fff" />
        <Rect x="57" y="74" width="6" height="16" rx="3" fill="#fff" />
      </Svg>
    </ArtFrame>
  );
}

export function KeyArt({ size = 120 }: { size?: number }) {
  const id = useId("ky");
  return (
    <ArtFrame size={size} vb={120} stars={[[20, 26, 8, "#0B8A6F"], [100, 96, 7, "#AF52DE"], [98, 20, 6, "#FFD60A"]]}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFB340" />
            <Stop offset="1" stopColor="#FF8A00" />
          </LinearGradient>
        </Defs>
        <G transform="rotate(-35 60 60)">
          <Circle cx="40" cy="60" r="22" fill={`url(#${id})`} />
          <Circle cx="40" cy="60" r="8" fill="#FFF1DE" />
          <Rect x="56" y="54" width="48" height="12" rx="6" fill={`url(#${id})`} />
          <Rect x="86" y="62" width="9" height="14" rx="3" fill="#FF8A00" />
          <Rect x="72" y="62" width="8" height="10" rx="3" fill="#FF8A00" />
        </G>
      </Svg>
    </ArtFrame>
  );
}

export function Trophy({ size = 120 }: { size?: number }) {
  const g = useId("tr");
  const c = useId("tc");
  const k = size / 120;
  return (
    <View style={{ width: size, height: size }}>
      <Pop style={{ position: "absolute", width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Defs>
            <LinearGradient id={g} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFE066" />
              <Stop offset="1" stopColor="#FFAA00" />
            </LinearGradient>
            <ClipPath id={c}>
              <Path d="M36 18h48v30a24 24 0 0 1-48 0z" />
            </ClipPath>
          </Defs>
          <Path d="M36 26H24a12 12 0 0 0 12 22M84 26h12a12 12 0 0 1-12 22" fill="none" stroke="#FFAA00" strokeWidth={6} />
          <Path d="M36 18h48v30a24 24 0 0 1-48 0z" fill={`url(#${g})`} />
          <G clipPath={`url(#${c})`}>
            <Rect x="60" y="10" width="12" height="70" fill="#fff" opacity={0.4} transform="skewX(-20)" />
          </G>
          <Rect x="54" y="70" width="12" height="16" fill="#FFAA00" />
          <Rect x="40" y="86" width="40" height="12" rx="4" fill="#C77700" />
        </Svg>
      </Pop>
      <Star x={18} y={22} r={8} color="#FFD60A" scale={k} />
      <Star x={104} y={16} r={7} color="#FF9500" scale={k} delay={600} />
      <Star x={106} y={80} r={6} color="#34C759" scale={k} delay={1200} />
    </View>
  );
}

export function Gauge({ level = "MEDIUM", size = 150 }: { level?: LevelKey; size?: number }) {
  const ang = { EASY: -60, MEDIUM: 0, HARD: 60, AUTO: 0 }[level];
  const reduce = useReducedMotion();
  const r = useSharedValue(reduce ? ang : -90);
  useEffect(() => {
    r.value = reduce ? ang : withSpring(ang, { damping: 12, stiffness: 120 });
  }, [ang, reduce, r]);
  const k = size / 150;
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: 21 * k }, { rotate: `${r.value}deg` }, { translateY: -21 * k }] }));
  const arc = (a0: number, a1: number, col: string) => {
    const R = 52;
    const p = (deg: number) => [75 + R * Math.cos(((deg - 90) * Math.PI) / 180), 72 + R * Math.sin(((deg - 90) * Math.PI) / 180)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return <Path d={`M${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`} fill="none" stroke={col} strokeWidth={14} strokeLinecap="round" />;
  };
  return (
    <View style={{ width: size, height: size * 0.6 }}>
      <Svg width={size} height={size * 0.6} viewBox="0 0 150 90" style={{ position: "absolute" }}>
        {arc(-84, -34, "#34C759")}
        {arc(-26, 26, "#FF9500")}
        {arc(34, 84, "#FF3B30")}
      </Svg>
      {/* needle: a 6×42 box whose pivot (75,72) sits at its bottom centre */}
      <Animated.View style={[{ position: "absolute", left: 72 * k, top: 30 * k, width: 6 * k, height: 42 * k }, a]}>
        <Svg width={6 * k} height={42 * k} viewBox="72 30 6 42">
          <Path d="M72 72 75 30 78 72z" fill="#1C1C1E" />
        </Svg>
      </Animated.View>
      <Svg width={size} height={size * 0.6} viewBox="0 0 150 90" style={{ position: "absolute" }}>
        <Circle cx="75" cy="72" r="8" fill="#1C1C1E" />
        <Circle cx="75" cy="72" r="3" fill="#fff" />
      </Svg>
    </View>
  );
}

export function WaveHand({ size = 110 }: { size?: number }) {
  const t = useLoop(2400);
  const k = size / 110;
  const a = useAnimatedStyle(() => {
    const p = t.value;
    const deg = p < 0.5 ? 16 * Math.sin(p * Math.PI * 4) : 0;
    return { transform: [{ translateX: 20 * k }, { translateY: 30 * k }, { rotate: `${deg}deg` }, { translateX: -20 * k }, { translateY: -30 * k }] };
  });
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[{ position: "absolute", width: size, height: size }, a]}>
        <Svg width={size} height={size} viewBox="0 0 110 110">
          <G transform="translate(19 17) scale(3)">
            <Path
              d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"
              fill="#FFCB4C"
              stroke="#E08A00"
              strokeWidth={1.3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        </Svg>
      </Animated.View>
      <Star x={14} y={24} r={7} color="#0B8A6F" scale={k} />
      <Star x={96} y={16} r={8} color="#AF52DE" scale={k} delay={600} />
      <Star x={100} y={90} r={6} color="#007AFF" scale={k} delay={1200} />
    </View>
  );
}

export function Sparkle({ size = 28 }: { size?: number }) {
  const k = size / 28;
  return (
    <View style={{ width: size, height: size }}>
      <Star x={14} y={14} r={10} color="#FFD60A" scale={k} />
      <Star x={24} y={5} r={4} color="#FF9500" scale={k} delay={600} />
      <Star x={4} y={22} r={3.5} color="#AF52DE" scale={k} delay={1200} />
    </View>
  );
}

const PIECES: [number, number, number, number | "50%", string, number][] = [
  [10, 18, 12, 3, "#FF9500", 20],
  [82, 14, 10, "50%", "#AF52DE", 0],
  [22, 72, 9, "50%", "#007AFF", 0],
  [88, 64, 13, 3, "#0B8A6F", 40],
  [64, 8, 8, "50%", "#FF3B30", 0],
  [36, 10, 8, 2, "#34C759", 60],
  [70, 84, 10, 2, "#FFD60A", 15],
  [6, 48, 7, "50%", "#AF52DE", 0],
  [50, 4, 9, 2, "#FF9500", 30],
  [94, 40, 8, "50%", "#FFD60A", 0],
];

function Piece({ x, y, s, r, c, a, i }: { x: number; y: number; s: number; r: number | "50%"; c: string; a: number; i: number }) {
  const reduce = useReducedMotion();
  const ty = useSharedValue(reduce ? 0 : -120);
  const o = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    ty.value = withDelay(i * 70, withTiming(0, { duration: 1100, easing: Easing.out(Easing.cubic) }));
    o.value = withDelay(i * 70, withTiming(1, { duration: 250 }));
  }, [reduce, i, ty, o]);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: ty.value }, { rotate: `${a}deg` }] }));
  return (
    <Animated.View
      style={[{ position: "absolute", left: `${x}%`, top: `${y}%`, width: s, height: s, borderRadius: r === "50%" ? s / 2 : r, backgroundColor: c }, st]}
    />
  );
}

/** absolutely positioned confetti that falls in once and rests where drawn */
export function Confetti() {
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, overflow: "hidden" }}>
      {PIECES.map(([x, y, s, r, c, a], i) => (
        <Piece key={i} x={x} y={y} s={s} r={r} c={c} a={a} i={i} />
      ))}
    </View>
  );
}

/** level card art: sprout (easy), bolt (medium), mountain + flag (hard), adaptive gauge (auto) */
export function LevelArt({ level, size = 52 }: { level: LevelKey; size?: number }) {
  const bg = level === "EASY" ? "#C8F0DE" : level === "MEDIUM" ? "#FFDDBF" : level === "AUTO" ? "#DFDCFF" : "#FFD3D9";
  const t = useLoop(2600);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.05 * Math.sin(t.value * Math.PI) }] }));
  return (
    <View style={{ width: size, height: size, borderRadius: 16, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={a}>
        <Svg width={size - 6} height={size - 6} viewBox="0 0 52 52">
          {level === "EASY" ? (
            <>
              <Path d="M26 40V26" stroke="#0C7A5E" strokeWidth={3} strokeLinecap="round" />
              <Path d="M26 28c-8 0-12-5-12-12 8 0 12 5 12 12z" fill="#34C759" />
              <Path d="M26 25c0-7 4-11 12-11 0 7-4 11-12 11z" fill="#1FA884" />
              <Ellipse cx="26" cy="41" rx="10" ry="3" fill="#0C7A5E" opacity={0.18} />
            </>
          ) : level === "MEDIUM" ? (
            <Path d="M29 8 15 29h10l-3 15 15-22H27z" fill="#FF9500" stroke="#E07800" strokeWidth={1.5} strokeLinejoin="round" />
          ) : level === "AUTO" ? (
            <>
              <Path d="M18 36V14M18 14l-6 6M18 14l6 6" stroke="#5856D6" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
              <Path d="M34 16v22M34 38l-6-6M34 38l6-6" stroke="#8E8CE8" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : (
            <>
              <Path d="M6 42 20 18l7 11 5-7 14 20z" fill="#FF6A5F" />
              <Path d="M20 18l4 6-4 3-3-2z" fill="#fff" />
              <Path d="M32 22V9" stroke="#1C1C1E" strokeWidth={2} strokeLinecap="round" />
              <Path d="M32 9h9l-2.5 3.5L41 16h-9z" fill="#FF3B30" />
            </>
          )}
        </Svg>
      </Animated.View>
    </View>
  );
}
