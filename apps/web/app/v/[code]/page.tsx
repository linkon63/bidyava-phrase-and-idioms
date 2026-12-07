/* /v/[code] — public certificate verification (W1/W2/W3). Server: metadata + og tags; client: the page itself. */
import type { Metadata } from "next";
import type { VerifyResponse } from "@phrase/shared/api";
import { verifyOnServer } from "@/lib/api/server";
import { VerifyView } from "./verify-view";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const id = decodeURIComponent(code).toUpperCase();
  try {
    const r = await verifyOnServer(id);
    if (r.state === "valid") {
      const { og } = r.certificate;
      return {
        title: { absolute: og.title },
        description: og.description,
        alternates: { canonical: `/v/${id}` },
        openGraph: { type: "website", siteName: "Bidyava: Phrases and Idioms", title: og.title, description: og.description, url: `/v/${id}`, locale: "en_US" },
        twitter: { card: "summary_large_image", title: og.title, description: og.description },
      };
    }
    const title = r.state === "not_found" ? "Certificate not found" : r.state === "revoked" ? "Certificate revoked" : "Valid certificate";
    return { title: `${title} · ${id}`, robots: { index: false, follow: false } };
  } catch {
    return { title: `Certificate ${id}`, robots: { index: false, follow: false } };
  }
}

export default async function VerifyPage({ params }: Props) {
  const { code } = await params;
  const id = decodeURIComponent(code).toUpperCase();
  // server-rendered: the visitor's first paint already has the result (the client view hydrates from it)
  let initial: VerifyResponse | undefined;
  try { initial = await verifyOnServer(id); } catch { initial = undefined; }
  return <VerifyView code={id} initial={initial} />;
}
