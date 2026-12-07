import type { Metadata, Viewport } from "next";
import { Great_Vibes, Hind_Siliguri, Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--f-inter", display: "swap" });
const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--f-bn", display: "swap" });
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--f-playfair", display: "swap" });
const vibes = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--f-vibes", display: "swap" });

const SITE_NAME = "Bidyava: Phrases and Idioms";
const DESCRIPTION = "Learn English idioms and phrases and Bangla বাগধারা with meanings in both languages, daily practice, free exams and missions with a certificate.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://idioms.neocomerz.com"),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["Bidyava", "idioms", "phrases", "proverbs", "English idioms", "Bangla idioms", "বাগধারা", "প্রবাদ", "vocabulary practice"],
  openGraph: { type: "website", siteName: SITE_NAME, title: SITE_NAME, description: DESCRIPTION, locale: "bn_BD", alternateLocale: ["en_US"] },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#F2F2F7", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={`${inter.variable} ${hind.variable} ${playfair.variable} ${vibes.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
