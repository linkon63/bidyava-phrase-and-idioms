/**
 * UI kit ported from design/src/app.css (iOS grouped look, pill buttons, glyph tiles, pastel cards).
 * Text picks Noto Sans Bengali for anything containing Bangla (digits included) and Inter for Latin.
 */
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Children, createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Image,
  ActivityIndicator,
  Animated as RNAnimated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Text as SvgText } from "react-native-svg";
import { fontFor, isBn, lineHeightFor, type Weight } from "../lib/fonts";
import { C, gradColors, levelColorOf, num, ratio, shadow, trackColorOf, type GradientName, type LevelKey, type TrackKey } from "../lib/theme";
import { Icon, type IconName } from "./Icon";

export { Icon, type IconName };

// ---------------------------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------------------------

type Variant = "h1" | "h2" | "h3" | "body" | "cap" | "over" | "idiom" | "large" | "title";
const VS: Record<Variant, { size: number; w: Weight; lh: number; color: string; ls?: number }> = {
  h1: { size: 28, w: "700", lh: 1.18, color: C.ink, ls: -0.6 },
  h2: { size: 21, w: "700", lh: 1.22, color: C.ink, ls: -0.3 },
  h3: { size: 16, w: "600", lh: 1.3, color: C.ink },
  body: { size: 15, w: "400", lh: 1.5, color: C.ink2 },
  cap: { size: 13, w: "400", lh: 1.4, color: C.ink3 },
  over: { size: 13, w: "600", lh: 1.3, color: C.ink3 },
  idiom: { size: 32, w: "700", lh: 1.12, color: C.ink, ls: -0.8 },
  large: { size: 34, w: "700", lh: 1.15, color: C.ink, ls: -0.8 },
  title: { size: 17, w: "600", lh: 1.25, color: C.ink },
};

export interface TxtProps {
  v?: Variant;
  size?: number;
  w?: Weight;
  color?: string;
  center?: boolean;
  lines?: number;
  lh?: number;
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
  onPress?: () => void;
  selectable?: boolean;
  /** tabular digits (streak, XP, score, timer) so numbers don't jump as they change */
  tabular?: boolean;
  /** one line that shrinks to fit (stat tiles); a number sets the minimum scale (default .6) */
  fit?: boolean | number;
}

function flatText(children: ReactNode): string {
  let s = "";
  Children.forEach(children, (c) => {
    if (typeof c === "string" || typeof c === "number") s += c;
    else if (c && typeof c === "object" && "props" in (c as any)) s += flatText((c as any).props.children);
  });
  return s;
}

/** set by a Bangla <Txt> so nested <Txt> pieces ("৭" + "/১০", "আজ " + "XP") stay in the same font */
const BnText = createContext(false);
const ANDROID = Platform.OS === "android";

export function Txt({ v, size, w, color, center, lines, lh, style, children, onPress, selectable, tabular, fit }: TxtProps) {
  const inBn = useContext(BnText);
  const base = v ? VS[v] : { size: 15, w: "400" as Weight, lh: 1.35, color: C.ink, ls: 0 };
  const fs = size ?? base.size;
  const text = flatText(children);
  const bn = inBn || isBn(text);
  const el = (
    <Text
      onPress={onPress}
      selectable={selectable}
      numberOfLines={fit ? 1 : lines}
      ellipsizeMode={lines || fit ? "tail" : undefined}
      adjustsFontSizeToFit={fit ? true : undefined}
      minimumFontScale={fit ? (typeof fit === "number" ? fit : 0.6) : undefined}
      style={[
        {
          fontFamily: fontFor(bn ? "অ" : text, w ?? base.w),
          fontSize: fs,
          lineHeight: lineHeightFor(fs, lh ?? base.lh, bn),
          color: color ?? base.color,
          letterSpacing: bn ? 0 : (base.ls ?? 0),
          textAlign: center ? "center" : undefined,
        },
        ANDROID ? { includeFontPadding: false, textAlignVertical: "center" } : null,
        tabular ? { fontVariant: ["tabular-nums"] } : null,
        style,
        // negative tracking breaks Bangla conjuncts and vowel signs
        bn ? { letterSpacing: 0 } : null,
      ]}
    >
      {children}
    </Text>
  );
  return bn && !inBn ? <BnText.Provider value>{el}</BnText.Provider> : el;
}

// ---------------------------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------------------------

export const Row = ({ gap = 12, style, children, between, wrap, align = "center" }: { gap?: number; style?: StyleProp<ViewStyle>; children?: ReactNode; between?: boolean; wrap?: boolean; align?: ViewStyle["alignItems"] }) => (
  <View style={[{ flexDirection: "row", alignItems: align, gap, justifyContent: between ? "space-between" : undefined, flexWrap: wrap ? "wrap" : undefined }, style]}>{children}</View>
);
export const Col = ({ gap = 8, style, children, center }: { gap?: number; style?: StyleProp<ViewStyle>; children?: ReactNode; center?: boolean }) => (
  <View style={[{ gap, alignItems: center ? "center" : undefined }, style]}>{children}</View>
);
export const Grow = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flex: 1, minWidth: 0 }, style]}>{children}</View>;
export const Spacer = () => <View style={{ flex: 1 }} />;
export const Divider = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: C.sep }, style]} />;

/** grid of N equal columns */
export function Grid({ cols = 2, gap = 12, children, style }: { cols?: number; gap?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  items.forEach((c, i) => {
    if (i % cols === 0) rows.push([]);
    rows[rows.length - 1].push(c);
  });
  return (
    <View style={[{ gap }, style]}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: "row", gap }}>
          {r.map((c, j) => (
            <View key={j} style={{ flex: 1, minWidth: 0 }}>
              {c}
            </View>
          ))}
          {Array.from({ length: cols - r.length }).map((_, j) => (
            <View key={"e" + j} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

export function Grad({ name = "brand", colors, style, children, angle = 140 }: { name?: GradientName; colors?: readonly [string, string, ...string[]]; style?: StyleProp<ViewStyle>; children?: ReactNode; angle?: number }) {
  const rad = ((num(angle, 140) - 90) * Math.PI) / 180;
  const dx = Math.cos(rad) / 2;
  const dy = Math.sin(rad) / 2;
  const ok = Array.isArray(colors) && colors.length >= 2 && colors.every((c) => typeof c === "string" && c.length > 0);
  const cs = ok ? colors : gradColors(name);
  return (
    <LinearGradient colors={cs} start={{ x: 0.5 - dx, y: 0.5 - dy }} end={{ x: 0.5 + dx, y: 0.5 + dy }} style={style}>
      {children}
    </LinearGradient>
  );
}

// ---------------------------------------------------------------------------------------------
// Screen + bars
// ---------------------------------------------------------------------------------------------

export function Screen({
  children,
  top,
  bottom,
  scroll = true,
  bg = C.bg,
  pad = true,
  gap = 14,
  overlay,
  tabs,
  contentStyle,
}: {
  children?: ReactNode;
  top?: ReactNode;
  bottom?: ReactNode;
  scroll?: boolean;
  bg?: string;
  pad?: boolean;
  gap?: number;
  overlay?: ReactNode;
  tabs?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const ins = useSafeAreaInsets();
  const inner = [{ paddingHorizontal: pad ? 16 : 0, paddingTop: 4, paddingBottom: tabs ? 110 : 16, gap }, contentStyle];
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: ins.top }}>
      {top}
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={inner} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
      {bottom ? <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(ins.bottom, 16) + 8, gap: 10 }}>{bottom}</View> : null}
      {overlay}
    </View>
  );
}

export function IconBtn({ icon, onPress, flat, tint, size = 40, color, label, dark }: { icon: IconName; onPress?: () => void; flat?: boolean; tint?: boolean; size?: number; color?: string; label?: string; dark?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? icon}
      onPress={onPress}
      hitSlop={Math.max(6, Math.ceil((44 - size) / 2))}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 },
        flat ? null : tint ? { backgroundColor: C.brand50 } : dark ? { backgroundColor: "rgba(255,255,255,.2)" } : { backgroundColor: "rgba(255,255,255,.92)", ...shadow.soft },
      ]}
    >
      <Icon name={icon} size={20} color={color ?? (tint ? C.brand : dark ? "#fff" : C.ink)} />
    </Pressable>
  );
}

/** iOS nav bar: glass circle buttons, centred 17/600 title. */
export function TopBar({ title, left, right, back = true, onBack, center }: { title?: string; left?: ReactNode; right?: ReactNode; back?: boolean; onBack?: () => void; center?: ReactNode }) {
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/home")));
  return (
    <View style={{ height: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 }}>
      <View style={{ minWidth: 40, flexDirection: "row", gap: 8 }}>{left ?? (back ? <IconBtn icon="left" onPress={goBack} label="back" /> : null)}</View>
      <View style={{ flex: 1, alignItems: "center" }}>{center ?? (title ? <Txt v="title" lines={1}>{title}</Txt> : null)}</View>
      <View style={{ minWidth: 40, flexDirection: "row", gap: 8, justifyContent: "flex-end" }}>{right}</View>
    </View>
  );
}

/** 34/700 large title row (tab roots). */
export function LargeTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ height: 60, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Txt v="large" style={{ flex: 1 }} lines={1}>
        {title}
      </Txt>
      {right}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// Buttons, chips, tags
// ---------------------------------------------------------------------------------------------

/**
 * primary = brand fill · sec = white with a 1.5px border · tinted = brand50 fill · gray = grey fill ·
 * danger = red tint (destructive, secondary) · bad = solid red (destructive, primary) · ghost = inline text links only.
 */
export type BtnVariant = "primary" | "sec" | "tinted" | "gray" | "ghost" | "accent" | "ok" | "bad" | "danger" | "dark" | "white" | "li" | "fb";
const BTN: Record<BtnVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: C.brand, fg: "#fff" },
  sec: { bg: C.surface, fg: C.ink, border: "#C7C7CC" },
  tinted: { bg: C.brand50, fg: C.brand700 },
  gray: { bg: "#E5E5EA", fg: C.ink },
  danger: { bg: C.bad50, fg: C.badInk },
  ghost: { bg: "transparent", fg: C.brand },
  accent: { bg: C.accent, fg: "#fff" },
  ok: { bg: C.okFill, fg: "#fff" },
  bad: { bg: C.bad, fg: "#fff" },
  dark: { bg: C.ink, fg: "#fff" },
  white: { bg: "#fff", fg: C.brand },
  li: { bg: C.li, fg: "#fff" },
  fb: { bg: C.fb, fg: "#fff" },
};

export function Button({
  title,
  onPress,
  v = "primary",
  sm,
  icon,
  iconRight,
  disabled,
  loading,
  style,
  height,
  fg,
  leading,
}: {
  title: string;
  onPress?: () => void;
  v?: BtnVariant;
  sm?: boolean;
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  height?: number;
  fg?: string;
  leading?: ReactNode;
}) {
  const s = disabled ? { bg: C.surface2, fg: "#8E8E93", border: "#D1D1D6" } : (BTN[v] ?? BTN.primary);
  const color = disabled ? s.fg : (fg ?? s.fg);
  const h = height ?? (sm ? 36 : 52);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || loading) }}
      disabled={disabled || loading}
      onPress={onPress}
      hitSlop={h < 44 ? Math.ceil((44 - h) / 2) : undefined}
      style={({ pressed }) => [
        {
          height: h,
          minWidth: 44,
          maxWidth: "100%",
          borderRadius: 999,
          backgroundColor: pressed && v === "ghost" ? C.brand50 : s.bg,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: sm ? 6 : 8,
          paddingHorizontal: sm ? 14 : 16,
          alignSelf: sm ? "flex-start" : "stretch",
          opacity: pressed ? 0.75 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        "border" in s && s.border ? { borderWidth: 1.5, borderColor: s.border } : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {leading}
          {icon ? <Icon name={icon} size={sm ? 16 : 20} color={color} stroke={2.2} /> : null}
          {/* one line; on device a long Bangla label shrinks a little before it ellipsizes (never wraps into the border) */}
          <Txt size={sm ? 15 : 17} w="600" color={color} fit={0.8} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
          {iconRight ? <Icon name={iconRight} size={sm ? 16 : 20} color={color} stroke={2.2} /> : null}
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, on, onPress, icon, style }: { label: string; on?: boolean; onPress?: () => void; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      hitSlop={5}
      style={({ pressed }) => [
        { height: 36, paddingHorizontal: 14, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: on ? C.ink : pressed ? C.surface2 : C.surface },
        on ? { borderWidth: 1.5, borderColor: C.ink } : { borderWidth: 1.5, borderColor: "#D1D1D6" },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={15} color={on ? "#fff" : C.ink} /> : null}
      <Txt size={14} w="500" color={on ? "#fff" : C.ink} lines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** horizontally scrolling chips, bleeding to the screen edge (`inset` = the parent's side padding) */
export function ChipRow({ children, inset = 16 }: { children?: ReactNode; inset?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -inset, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: inset, paddingVertical: 4, gap: 8, alignItems: "center" }}>
      {children}
    </ScrollView>
  );
}

export type TagKind = "en" | "bn" | "mix" | "ok" | "bad" | "warn" | "gray" | "glass" | "brand";
const TAG: Record<TagKind, [string, string]> = {
  en: [C.en50, C.en],
  bn: [C.bn50, C.bn],
  mix: [C.mix50, C.mix],
  ok: [C.ok50, C.ok],
  bad: [C.bad50, C.badInk],
  warn: [C.accent50, C.accent700],
  gray: [C.surface2, C.ink2],
  glass: ["rgba(255,255,255,.22)", "#fff"],
  brand: [C.brand, "#fff"],
};
export function Tag({ label, kind = "gray", icon }: { label: string; kind?: TagKind; icon?: IconName }) {
  const [bg, fg] = TAG[kind] ?? TAG.gray;
  return (
    <View style={{ height: 22, paddingHorizontal: 8, borderRadius: 999, backgroundColor: bg, flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" }}>
      {icon ? <Icon name={icon} size={12} color={fg} stroke={2.4} /> : null}
      <Txt size={11.5} w="600" color={fg} lh={1.2} lines={1}>
        {label}
      </Txt>
    </View>
  );
}
export const trackTag = (track: TrackKey | "EN" | "BN" | string): { label: string; kind: TagKind } =>
  track === "ENGLISH" || track === "EN" ? { label: "EN", kind: "en" } : track === "BANGLA" || track === "BN" ? { label: "বাংলা", kind: "bn" } : { label: "Mixed", kind: "mix" };

export function Pill({ children, kind = "fire", style }: { children?: ReactNode; kind?: "fire" | "timer" | "white" | "glass" | "ok"; style?: StyleProp<ViewStyle> }) {
  const bg = { fire: C.accent50, timer: C.ink, white: "#fff", glass: "rgba(255,255,255,.22)", ok: C.ok50 }[kind];
  return (
    <View style={[{ height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: bg, flexDirection: "row", alignItems: "center", gap: 5 }, kind === "white" ? shadow.soft : null, style]}>{children}</View>
  );
}

// ---------------------------------------------------------------------------------------------
// Surfaces
// ---------------------------------------------------------------------------------------------

export type CardKind = "white" | "mint" | "sky" | "lav" | "peach" | "rose" | "lemon" | "teal" | "tint" | "flat" | "surface2";
const CARD_BG: Record<CardKind, string> = { white: C.surface, flat: C.surface, mint: C.mint, sky: C.sky, lav: C.lav, peach: C.peach, rose: C.rose, lemon: C.lemon, teal: C.teal, tint: C.brand50, surface2: C.surface2 };
export function Card({ kind = "white", children, style, onPress, pad = 16, gap = 8 }: { kind?: CardKind; children?: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; pad?: number; gap?: number }) {
  const st = [{ backgroundColor: CARD_BG[kind] ?? C.surface, borderRadius: 22, padding: pad, gap }, kind === "white" ? shadow.card : null, style];
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [st, { opacity: pressed ? 0.85 : 1 }]}>
        {children}
      </Pressable>
    );
  return <View style={st}>{children}</View>;
}

export function Hero({ grad = "brand", children, style, onPress }: { grad?: GradientName; children?: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const glow = { brand: "rgba(11,138,111,.28)", orange: "rgba(255,138,0,.28)", purple: "rgba(142,63,214,.26)", blue: "rgba(0,100,224,.24)", indigo: "rgba(75,71,214,.26)" } as Record<string, string>;
  const body = (
    <Grad name={grad} style={[{ borderRadius: 26, padding: 18, overflow: "hidden", gap: 10 }, style]}>
      <View style={{ position: "absolute", right: -40, top: -50, width: 170, height: 170, borderRadius: 85, backgroundColor: "rgba(255,255,255,.12)" }} />
      {children}
    </Grad>
  );
  const wrap = { borderRadius: 26, shadowColor: glow[grad] ?? "#000", shadowOpacity: 1, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 6 };
  if (onPress)
    return (
      <Pressable onPress={onPress} style={wrap}>
        {body}
      </Pressable>
    );
  return <View style={wrap}>{body}</View>;
}

/** gradient glyph tile (sym / sym.lg / sym.xl) */
export function Sym({ icon, grad = "gray", size = 30, iconSize, children, glass, color }: { icon?: IconName; grad?: GradientName; size?: number; iconSize?: number; children?: ReactNode; glass?: boolean; color?: string }) {
  const radius = size >= 64 ? 18 : size >= 48 ? 13 : size >= 36 ? 10 : 8;
  const inner = icon ? <Icon name={icon} size={iconSize ?? Math.round(size * 0.56)} color={color ?? "#fff"} stroke={2} /> : children;
  if (glass)
    return <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: "rgba(255,255,255,.22)", alignItems: "center", justifyContent: "center" }}>{inner}</View>;
  return (
    <Grad name={grad} style={{ width: size, height: size, borderRadius: radius, alignItems: "center", justifyContent: "center" }}>
      {inner}
    </Grad>
  );
}

export function Avatar({ name, size = 44, grad = "orange" }: { name?: string | null; size?: number; grad?: GradientName }) {
  const ch = (name ?? "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <Grad name={grad} style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center" }}>
      <Txt size={size * 0.4} w="700" color="#fff">
        {ch}
      </Txt>
    </Grad>
  );
}

export function Progress({ value, color = C.brand, glass, height = 6, style }: { value: number; color?: string; glass?: boolean; height?: number; style?: StyleProp<ViewStyle> }) {
  const p = ratio(num(value), 1);
  return (
    <View style={[{ height, borderRadius: 99, backgroundColor: glass ? "rgba(255,255,255,.28)" : "rgba(118,118,128,.16)", overflow: "hidden" }, style]}>
      <View style={{ width: `${p * 100}%`, height: "100%", borderRadius: 99, backgroundColor: glass ? "#fff" : color }} />
    </View>
  );
}

/** conic ring with a white centre (SVG stroke) */
export function Ring({ value, size = 72, color = C.brand, track = "rgba(118,118,128,.14)", children, thick = 7, inner = C.surface }: { value: number; size?: number; color?: string; track?: string; children?: ReactNode; thick?: number; inner?: string }) {
  const r = Math.max(1, (size - thick) / 2);
  const circ = 2 * Math.PI * r;
  const p = ratio(num(value), 1);
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={thick} fill={inner} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={thick}
          fill="none"
          strokeDasharray={`${circ * p} ${circ}`}
          strokeLinecap={p > 0 && p < 1 ? "round" : "butt"}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function Seg<T extends string>({ items, value, onChange, style }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: "row", backgroundColor: "rgba(118,118,128,.12)", borderRadius: 10, padding: 2 }, style]}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable
            key={it.id}
            onPress={() => onChange(it.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[{ flex: 1, minWidth: 0, height: 34, paddingHorizontal: 6, borderRadius: 8, alignItems: "center", justifyContent: "center" }, on ? { backgroundColor: C.surface, ...shadow.soft } : null]}
          >
            <Txt size={14} w={on ? "600" : "500"} lines={1}>
              {it.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: "rgba(120,120,128,.16)", true: C.okFill }}
      thumbColor="#fff"
      {...({ activeThumbColor: "#fff" } as object)}
    />
  );
}

export function Radio({ on, size = 22 }: { on?: boolean; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: on ? 0 : 2, borderColor: "#C7C7CC", backgroundColor: on ? C.brand : "transparent", alignItems: "center", justifyContent: "center" }}>
      {on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" }} /> : null}
    </View>
  );
}
export function Check({ on, size = 22, color = C.brand }: { on?: boolean; size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: on ? 0 : 2, borderColor: "#C7C7CC", backgroundColor: on ? color : "transparent", alignItems: "center", justifyContent: "center" }}>
      {on ? <Icon name="check" size={size * 0.62} color="#fff" stroke={3} /> : null}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------------------------

export function List({ children, style, header, footer }: { children?: ReactNode; style?: StyleProp<ViewStyle>; header?: string; footer?: string }) {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      {header ? (
        <Txt size={13} color={C.ink3} style={{ paddingHorizontal: 16, textTransform: "uppercase", letterSpacing: 0.2 }}>
          {header}
        </Txt>
      ) : null}
      <View style={[{ backgroundColor: C.surface, borderRadius: 16, overflow: "hidden" }, style]}>
        {items.map((c, i) => (
          <View key={i}>
            {i > 0 ? <Divider style={{ marginLeft: 16 }} /> : null}
            {c}
          </View>
        ))}
      </View>
      {footer ? (
        <Txt v="cap" style={{ paddingHorizontal: 16 }}>
          {footer}
        </Txt>
      ) : null}
    </View>
  );
}

export function Li({
  title,
  sub,
  left,
  right,
  value,
  chev = true,
  onPress,
  danger,
  titleNode,
}: {
  title?: string;
  sub?: string;
  left?: ReactNode;
  right?: ReactNode;
  value?: string;
  chev?: boolean;
  onPress?: () => void;
  danger?: boolean;
  titleNode?: ReactNode;
}) {
  const body = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 11, minHeight: 52 }}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        {titleNode ?? (
          <Txt size={16} color={danger ? C.bad : C.ink} w={danger ? "600" : "400"}>
            {title}
          </Txt>
        )}
        {sub ? <Txt v="cap">{sub}</Txt> : null}
      </View>
      {value ? (
        <Txt size={15} color={C.ink3} lines={1} style={{ flexShrink: 1, maxWidth: "45%", textAlign: "right" }}>
          {value}
        </Txt>
      ) : null}
      {right}
      {chev && onPress ? <Icon name="right" size={18} color="#C4C4C7" /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed ? "#F2F2F4" : "transparent" })}>
      {body}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------------------------

export function Input({ icon, err, right, style, inputStyle, ...rest }: TextInputProps & { icon?: IconName; err?: boolean; right?: ReactNode; inputStyle?: StyleProp<TextStyle> }) {
  const [focus, setFocus] = useState(false);
  return (
    <View
      style={[
        { height: 52, borderRadius: 14, backgroundColor: C.surface, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, borderWidth: focus || err ? 2 : 1, borderColor: err ? C.bad : focus ? C.brand : C.line },
        style as StyleProp<ViewStyle>,
      ]}
    >
      {icon ? <Icon name={icon} size={19} color={err ? C.bad : focus ? C.brand : C.ink3} /> : null}
      <TextInput
        placeholderTextColor="#AEAEB2"
        {...rest}
        onFocus={(e) => {
          setFocus(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          rest.onBlur?.(e);
        }}
        style={[{ flex: 1, fontSize: 16, color: C.ink, fontFamily: fontFor(rest.value || rest.placeholder || "", "400"), height: "100%", minWidth: 0, paddingVertical: 0, includeFontPadding: false, textAlignVertical: "center" }, { outlineStyle: "none" } as object, inputStyle]}
      />
      {right}
    </View>
  );
}

export function SearchInput(props: TextInputProps) {
  return (
    <View style={{ height: 38, borderRadius: 12, backgroundColor: "rgba(118,118,128,.12)", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10 }}>
      <Icon name="search" size={17} color={C.ink3} />
      <TextInput
        placeholderTextColor={C.ink3}
        {...props}
        style={[{ flex: 1, fontSize: 16, color: C.ink, fontFamily: fontFor(props.value || props.placeholder || "", "400"), height: "100%", minWidth: 0, paddingVertical: 0, includeFontPadding: false, textAlignVertical: "center" }, { outlineStyle: "none" } as object]}
      />
    </View>
  );
}

/** grouped field rows (54 high, separator inset 48) */
export function Fields({ children, err }: { children?: ReactNode; err?: boolean }) {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={{ backgroundColor: C.surface, borderRadius: 14, overflow: "hidden", borderWidth: err ? 2 : 1, borderColor: err ? C.bad : C.line }}>
      {items.map((c, i) => (
        <View key={i}>
          {i > 0 ? <Divider style={{ marginLeft: 48 }} /> : null}
          {c}
        </View>
      ))}
    </View>
  );
}
export function FieldRow({ icon, right, err, ...rest }: TextInputProps & { icon: IconName; right?: ReactNode; err?: boolean }) {
  return (
    <View style={{ height: 54, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16 }}>
      <Icon name={icon} size={19} color={err ? C.bad : C.ink3} />
      <TextInput
        placeholderTextColor="#AEAEB2"
        {...rest}
        style={[{ flex: 1, fontSize: 16, color: C.ink, fontFamily: fontFor(rest.value || rest.placeholder || "", "400"), height: "100%", minWidth: 0, paddingVertical: 0, includeFontPadding: false, textAlignVertical: "center" }, { outlineStyle: "none" } as object]}
      />
      {right}
    </View>
  );
}

/** 4-bar password strength meter */
export function Strength({ password }: { password: string }) {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-zA-Z]/.test(password) && /\d/.test(password)) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password) || password.length >= 12) score++;
  if (!password) score = 0;
  const col = score <= 1 ? C.bad : score === 2 ? C.accent : C.okFill;
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < score ? col : "rgba(118,118,128,.16)" }} />
      ))}
    </View>
  );
}
export const passwordScore = (p: string) => (p.length >= 8 ? 1 : 0) + (/[a-zA-Z]/.test(p) && /\d/.test(p) ? 1 : 0);

// ---------------------------------------------------------------------------------------------
// Option (quiz answer)
// ---------------------------------------------------------------------------------------------

export type OptState = "idle" | "sel" | "ok" | "bad" | "dim";
export function Opt({ k, text, state = "idle", onPress, disabled }: { k: string; text: string; state?: OptState; onPress?: () => void; disabled?: boolean }) {
  const s = {
    idle: { bg: C.surface, ring: C.line, w: 1, keyBg: C.surface2, keyFg: C.ink2 },
    sel: { bg: C.brand50, ring: C.brand, w: 2, keyBg: C.brand, keyFg: "#fff" },
    ok: { bg: C.ok50, ring: C.okFill, w: 2, keyBg: C.okFill, keyFg: "#fff" },
    bad: { bg: C.bad50, ring: C.bad, w: 2, keyBg: C.bad, keyFg: "#fff" },
    dim: { bg: C.surface, ring: C.line, w: 1, keyBg: C.surface2, keyFg: C.ink2 },
  }[state];
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 15 - (s.w - 1), paddingHorizontal: 16 - (s.w - 1), borderRadius: 16, backgroundColor: s.bg, borderWidth: s.w, borderColor: s.ring, opacity: state === "dim" ? 0.42 : pressed ? 0.8 : 1 },
      ]}
    >
      <View style={{ width: 28, height: 28, flexShrink: 0, borderRadius: 14, backgroundColor: s.keyBg, alignItems: "center", justifyContent: "center" }}>
        {state === "ok" ? <Icon name="check" size={16} color="#fff" stroke={3} /> : state === "bad" ? <Icon name="x" size={16} color="#fff" stroke={3} /> : <Txt size={13} w="700" color={s.keyFg}>{k}</Txt>}
      </View>
      <Txt size={15.5} w="500" style={{ flex: 1, minWidth: 0 }}>
        {text ?? ""}
      </Txt>
    </Pressable>
  );
}

/** selectable card row (select / select.on) */
export function Select({ on, onPress, children, style }: { on?: boolean; onPress?: () => void; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: !!on }}
      style={[
        { flexDirection: "row", gap: 14, alignItems: "center", padding: on ? 15 : 16, borderRadius: 20, backgroundColor: on ? "#F4FBF8" : C.surface, borderWidth: on ? 2 : 1, borderColor: on ? C.brand : C.line },
        on ? { shadowColor: "rgba(11,138,111,.12)", shadowOpacity: 1, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } } : null,
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------------------------
// Level bits (lvlchip, meter)
// ---------------------------------------------------------------------------------------------

export const LEVEL_LABEL: Record<LevelKey, [string, string]> = { EASY: ["Easy", "সহজ"], MEDIUM: ["Medium", "মাঝারি"], HARD: ["Hard", "কঠিন"], AUTO: ["Auto", "অটো"] };
/** [en, bn] label of a practice level; unknown → Medium */
export const levelLabel = (l: string | null | undefined): [string, string] => LEVEL_LABEL[l as LevelKey] ?? LEVEL_LABEL.MEDIUM;
export function Meter({ level, size = 1 }: { level: LevelKey; size?: number }) {
  if (level === "AUTO") {
    return (
      <View style={{ flexDirection: "row", gap: 3 * size, alignItems: "flex-end", height: 22 * size }}>
        {[11, 20, 14].map((h, i) => (
          <View key={i} style={{ width: 6 * size, height: h * size, borderRadius: 2, backgroundColor: i === 1 ? "#5856D6" : "#8E8CE8" }} />
        ))}
      </View>
    );
  }
  const n = level === "EASY" ? 1 : level === "MEDIUM" ? 2 : 3;
  const col = level === "EASY" ? "#1FA884" : level === "MEDIUM" ? "#FF9500" : "#FF3B30";
  return (
    <View style={{ flexDirection: "row", gap: 3 * size, alignItems: "flex-end", height: 22 * size }}>
      {[9, 15, 22].map((h, i) => (
        <View key={i} style={{ width: 6 * size, height: h * size, borderRadius: 2, backgroundColor: i < n ? col : "rgba(0,0,0,.12)" }} />
      ))}
    </View>
  );
}
export function LevelChip({ level, label }: { level: LevelKey; label: string }) {
  const c = levelColorOf(level);
  return (
    <View style={{ height: 26, paddingHorizontal: 10, borderRadius: 999, backgroundColor: c.card, flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start" }}>
      <Meter level={level} size={0.5} />
      <Txt size={12.5} w="600" color={c.fg} lines={1}>
        {label}
      </Txt>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// Day dots, stats, dots
// ---------------------------------------------------------------------------------------------

export function DayDot({ label, state, glass, size = 38 }: { label: string; state: "done" | "now" | "todo" | "missed"; glass?: boolean; size?: number }) {
  let bg: string = C.surface2;
  let fg: string = C.ink3;
  let ring: string | undefined;
  if (glass) {
    bg = state === "done" ? "#fff" : state === "now" ? "#FFD60A" : "rgba(255,255,255,.2)";
    fg = state === "done" ? C.brand : state === "now" ? C.ink : "rgba(255,255,255,.85)";
  } else if (state === "done") {
    bg = C.okFill;
    fg = "#fff";
  } else if (state === "now") {
    bg = "#fff";
    fg = C.brand;
    ring = C.brand;
  } else if (state === "missed") {
    bg = C.bad50;
    fg = C.badInk;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center", borderWidth: ring ? 2.5 : 0, borderColor: ring }}>
      {state === "done" && !glass ? <Icon name="check" size={size * 0.42} color="#fff" stroke={3} /> : <Txt size={size >= 38 ? 13 : 12} w="700" color={fg} lh={1.2} fit={0.7}>{label}</Txt>}
    </View>
  );
}

export function Dots({ n, i }: { n: number; i: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 6, justifyContent: "center" }}>
      {Array.from({ length: n }).map((_, k) => (
        <View key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 99, backgroundColor: k === i ? C.brand : "#D1D1D6" }} />
      ))}
    </View>
  );
}

export function Stat({ value, label, kind = "white", icon, color }: { value: string; label: string; kind?: CardKind; icon?: ReactNode; color?: string }) {
  return (
    <Card kind={kind} pad={14} gap={4} style={{ alignItems: "center" }}>
      {icon}
      <Txt size={20} w="700" color={color} fit tabular center>
        {value}
      </Txt>
      <Txt v="cap" center lines={2}>
        {label}
      </Txt>
    </Card>
  );
}

export function StepBar({ step, total = 3 }: { step: number; total?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 6, width: 120 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < step ? C.brand : "rgba(118,118,128,.18)" }} />
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------
// Sheet (bottom, floating 8px from the edges, radius 38, scrim .32)
// ---------------------------------------------------------------------------------------------

export function Sheet({ visible, onClose, children, gap = 14 }: { visible: boolean; onClose?: () => void; children?: ReactNode; gap?: number }) {
  const ins = useSafeAreaInsets();
  const y = useRef(new RNAnimated.Value(visible ? 0 : 600)).current;
  useEffect(() => {
    RNAnimated.timing(y, { toValue: visible ? 0 : 600, duration: 260, useNativeDriver: false }).start();
  }, [visible, y]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,.32)" }]} onPress={onClose} accessibilityLabel="close" />
      <RNAnimated.View
        style={{
          position: "absolute",
          left: 8,
          right: 8,
          bottom: 8 + Math.max(0, ins.bottom - 20),
          backgroundColor: C.surface,
          borderRadius: 38,
          paddingTop: 8,
          paddingHorizontal: 18,
          paddingBottom: 26,
          maxHeight: "92%",
          transform: [{ translateY: y }],
          ...shadow.float,
        }}
      >
        <View style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: "#D1D1D6", alignSelf: "center", marginBottom: 4 + gap }} />
        {/* long content (small phones, big Bangla text) scrolls inside the sheet instead of running off-screen */}
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap }} bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </RNAnimated.View>
    </Modal>
  );
}

// ---------------------------------------------------------------------------------------------
// Brand bits
// ---------------------------------------------------------------------------------------------

/** the Bidyava logo on a rounded white square */
export function LogoMark({ size = 64 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }}>
      <Image source={require("../assets/images/logo-mark.png")} style={{ width: size * 0.8, height: size * 0.8 }} resizeMode="contain" accessibilityLabel="Bidyava logo" />
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ padding: 40, alignItems: "center", gap: 10 }}>
      <ActivityIndicator color={C.brand} />
      {label ? <Txt v="cap">{label}</Txt> : null}
    </View>
  );
}

export const trackColor = (t: TrackKey | string) => trackColorOf(t);
