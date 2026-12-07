import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://idioms.neocomerz.com";

/** Public pages only; everything else needs a session. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/onboarding", "/signup", "/login"].map((path, i) => ({ url: `${SITE}${path}`, changeFrequency: "monthly", priority: i === 0 ? 1 : 0.7 }));
}
