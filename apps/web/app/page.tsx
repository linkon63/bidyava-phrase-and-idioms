"use client";
/* 01 Splash — brand moment while the session is checked. */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LogoMark } from "@/components/art";
import { useSession } from "@/lib/api/hooks";

export default function Splash() {
  const s = useSession();
  const router = useRouter();
  useEffect(() => {
    if (s.isLoading) return;
    const h = setTimeout(() => router.replace(s.data ? "/home" : "/onboarding"), 700);
    return () => clearTimeout(h);
  }, [s.isLoading, s.data, router]);
  return (
    <main style={{ minHeight: "100dvh", background: "linear-gradient(160deg,#0E7C66 0%,#0A5F59 55%,#12485E 100%)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22, textAlign: "center", padding: 24 }}>
      <div className="a-pop" style={{ boxShadow: "0 20px 50px rgba(0,0,0,.25)", borderRadius: 30 }}><LogoMark size={104} /></div>
      <div className="col g8" style={{ alignItems: "center" }}>
        <h1 className="h1" style={{ fontSize: 34 }}>Bidyava<span style={{ display: "block", fontSize: 20, fontWeight: 600 }}>Phrases and Idioms</span></h1>
        <div className="bn" style={{ fontSize: 17, opacity: 0.85 }}>ইডিয়ম ও বাগধারা — প্রতিদিন একটু করে</div>
      </div>
      <div style={{ position: "absolute", bottom: 48, color: "rgba(255,255,255,.7)", fontSize: 13, fontWeight: 600 }}>
        English · <span className="bn">বাংলা</span> · Mixed
      </div>
    </main>
  );
}
