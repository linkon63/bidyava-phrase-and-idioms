"use client";
/* App chrome: auth guard, floating tab bar on phones, sidebar from md up (kit.py tabbar + admin .side). */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon, type IconName } from "./icon";
import { LogoMark } from "./art";
import { ErrorState, OfflineBanner } from "./kit";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/api/hooks";
import type { Role } from "@phrase/shared/api";

export const TABS: { href: string; icon: IconName; en: string; bn: string }[] = [
  { href: "/home", icon: "home", en: "Home", bn: "হোম" },
  { href: "/learn", icon: "book", en: "Learn", bn: "শিখি" },
  { href: "/practice", icon: "zap", en: "Practice", bn: "প্র্যাকটিস" },
  { href: "/exams", icon: "clipboard", en: "Exams", bn: "পরীক্ষা" },
  { href: "/missions", icon: "flag", en: "Missions", bn: "মিশন" },
];
const MORE: { href: string; icon: IconName; en: string; bn: string }[] = [
  { href: "/profile", icon: "user", en: "Profile", bn: "প্রোফাইল" },
  { href: "/certificates", icon: "award", en: "Certificates", bn: "সার্টিফিকেট" },
  { href: "/settings", icon: "settings", en: "Settings", bn: "সেটিংস" },
];

const isOn = (path: string, href: string) => path === href || path.startsWith(href + "/");

/** Redirects to /login when there is no session (and to /home when the role is too low). */
export function RequireAuth({ children, roles }: { children: React.ReactNode; roles?: Role[] }) {
  const s = useSession();
  const router = useRouter();
  const path = usePathname();
  const denied = !!s.data && !!roles && !roles.includes(s.data.role);
  useEffect(() => {
    if (s.isLoading || s.isError) return;
    if (!s.data) router.replace(`/login?next=${encodeURIComponent(path)}`);
    else if (denied) router.replace("/home");
  }, [s.isLoading, s.isError, s.data, denied, router, path]);
  if (s.isError) {
    return (
      <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
        <ErrorState error={s.error} retry={() => s.refetch()} />
      </div>
    );
  }
  if (s.isLoading || !s.data || denied) {
    return (
      <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center" }} aria-busy="true">
        <div className="a-breathe"><LogoMark size={64} /></div>
      </div>
    );
  }
  return <>{children}</>;
}

export function LangToggle({ compact }: { compact?: boolean }) {
  const { lang, setLang } = useI18n();
  return (
    <div className="seg" style={{ width: compact ? 104 : "100%" }} role="radiogroup" aria-label="Language / ভাষা">
      {(["BN", "EN"] as const).map((l) => (
        <div key={l} role="radio" aria-checked={lang === l} tabIndex={0} className={lang === l ? "on" : ""} style={{ cursor: "pointer", height: 28, fontSize: 13 }}
          onClick={() => setLang(l)} onKeyDown={(e) => e.key === "Enter" && setLang(l)}>
          {l === "BN" ? "বাংলা" : "EN"}
        </div>
      ))}
    </div>
  );
}

function SideNav() {
  const path = usePathname();
  const { t } = useI18n();
  const s = useSession();
  const admin = s.data && (s.data.role === "ADMIN" || s.data.role === "EDITOR");
  const nav = (x: (typeof TABS)[number]) => {
    const on = isOn(path, x.href);
    return (
      <Link key={x.href} href={x.href} className={`nav${on ? " on" : ""}`} aria-current={on ? "page" : undefined}>
        <Icon name={x.icon} size={19} fill={on ? "currentColor" : "none"} fo={on ? 0.22 : undefined} /> {t(x.en, x.bn)}
      </Link>
    );
  };
  return (
    <nav className="sidenav hidden md:flex" aria-label={t("Main", "মূল মেনু")}>
      <Link href="/home" className="row g10" style={{ padding: "0 8px 22px", fontWeight: 700, fontSize: 16 }}>
        <LogoMark size={34} /> <span className="nowrap">Bidyava<small style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--ink-2)" }}>Phrases and Idioms</small></span>
      </Link>
      {TABS.map(nav)}
      <div className="over" style={{ padding: "18px 12px 6px", fontSize: 11 }}>{t("You", "তুমি")}</div>
      {MORE.map(nav)}
      {admin && nav({ href: "/admin", icon: "shield", en: "Admin", bn: "অ্যাডমিন" })}
      <div className="spacer" />
      <div style={{ padding: "0 4px" }}><LangToggle /></div>
    </nav>
  );
}

/** Detail screens with their own bottom action bar hide the floating tab bar (as in the mockups). */
const NO_TABS = [/^\/learn\/(?!items$)[^/]+$/, /^\/exams\/(?!leaderboard$)[^/]+$/, /^\/missions\/(?!today$)[^/]+$/, /^\/certificates\/[^/]+$/];
export const hidesTabs = (path: string) => NO_TABS.some((r) => r.test(path));

function TabBar() {
  const path = usePathname();
  const { t } = useI18n();
  if (hidesTabs(path)) return null;
  return (
    <nav className="tabbar web md:hidden" aria-label={t("Main", "মূল মেনু")}>
      <div className="tabpill" style={{ height: 62 }}>
        {TABS.map((x) => {
          const on = isOn(path, x.href);
          return (
            <Link key={x.href} href={x.href} className={`tab${on ? " on" : ""}`} aria-current={on ? "page" : undefined}>
              <Icon name={x.icon} size={23} sw={on ? 2.3 : 2} fill={on ? "currentColor" : "none"} fo={on ? 0.22 : undefined} />
              {t(x.en, x.bn)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Learner layout: sidebar (md+) + centred column + floating tab bar (phones). */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <div className="flex min-h-dvh">
        <SideNav />
        <div className="flex-1 min-w-0">
          <OfflineBanner />
          <main>{children}</main>
        </div>
        <TabBar />
      </div>
    </RequireAuth>
  );
}
