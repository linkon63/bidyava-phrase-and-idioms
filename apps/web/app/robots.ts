import type { MetadataRoute } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://idioms.neocomerz.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/home", "/profile", "/settings", "/certificates", "/practice", "/reset-password"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
