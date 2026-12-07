"use client";
/* A2 Items — search, filter by lang / type / level / status, bulk publish, cursor paging. */
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { ContentStatus, Difficulty, Lang } from "@phrase/shared/api";
import { APage, BnText, Btn, LEVELS, LangTag, STATUSES, StatusTag, cap1 } from "@/components/admin";
import { Icon } from "@/components/icon";
import { Empty, ErrorState, Loading, useToast } from "@/components/kit";
import { useAdminCategories, useAdminGenerate, useAdminItems, useAdminSaveItem } from "@/lib/api/hooks";
import { itemToBody } from "./body";

function Items() {
  const router = useRouter();
  const sp = useSearchParams();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [lang, setLang] = useState<Lang | undefined>();
  const [difficulty, setDiff] = useState<Difficulty | undefined>();
  const [status, setStatus] = useState<ContentStatus | undefined>((sp.get("status") as ContentStatus) || undefined);
  const [category, setCat] = useState<string | undefined>();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const cats = useAdminCategories();
  const list = useAdminItems({ q: q || undefined, lang, difficulty, status, category, cursor: cursors[cursors.length - 1], limit: 20 });
  const save = useAdminSaveItem();
  const gen = useAdminGenerate();
  const reset = () => { setCursors([undefined]); setSel(new Set()); };
  const rows = list.data?.items ?? [];
  const missing = rows.filter((r) => r.questionCount === 0);

  const generateFor = async (ids: string[]) => {
    if (!ids.length) return;
    const r = await gen.mutateAsync({ itemIds: ids, status: "PUBLISHED", skipExisting: true });
    toast({ title: `${r.created} questions generated`, icon: "sparkles" });
    setSel(new Set());
  };

  const publish = async () => {
    const picked = rows.filter((r) => sel.has(r.id));
    await Promise.all(picked.map((r) => save.mutateAsync({ id: r.id, body: itemToBody(r, { status: "PUBLISHED" }) })));
    const needQ = picked.filter((r) => r.questionCount === 0).map((r) => r.id);
    if (needQ.length) await gen.mutateAsync({ itemIds: needQ, status: "PUBLISHED", skipExisting: true });
    toast({ title: `${picked.length} published`, icon: "check" });
    setSel(new Set());
  };
  const flt = (label: string, v: string | undefined, set: (v: string | undefined) => void, opts: [string, string][]) => (
    <label className="chip" style={{ paddingRight: 6 }}>
      <Icon name="filter" size={13} /><span>{label}:</span>
      <select value={v ?? ""} onChange={(e) => { set(e.target.value || undefined); reset(); }} style={{ border: 0, background: "transparent", font: "inherit", outline: "none" }}>
        <option value="">All</option>{opts.map(([id, l]) => <option key={id} value={id}>{l}</option>)}
      </select>
    </label>
  );

  return (
    <APage crumb="Content / Items" title="Items" actions={<><Link href="/admin/import" className="btn sec"><Icon name="upload" size={16} />Import Idioms</Link><Link href="/admin/items/new" className="btn"><Icon name="plus" size={16} />New item</Link></>}>
      <div className="row g10 wrap">
        <label className="ainput" style={{ width: 320, maxWidth: "100%" }}><Icon name="search" size={16} />
          <input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="Search text, meaning, example…" aria-label="Search items" /></label>
        {([[undefined, "All"], ["EN", "English"], ["BN", "বাংলা"]] as [Lang | undefined, string][]).map(([id, l]) => (
          <button key={l} type="button" className={`chip${lang === id ? " on" : ""}${id === "BN" ? " bn" : ""}`} onClick={() => { setLang(id); reset(); }}>{l}</button>
        ))}
        {flt("Level", difficulty, (v) => setDiff(v as Difficulty), LEVELS)}
        {flt("Status", status, (v) => setStatus(v as ContentStatus), STATUSES)}
        {flt("Category", category, setCat, (cats.data?.items ?? []).map((c) => [c.slug, c.nameEn]))}
        <div className="grow" />
        {sel.size > 0 ? (
          <>
            <span className="cap">{sel.size} selected</span>
            <Btn kind="sec sm" icon="sparkles" disabled={gen.isPending} onClick={() => generateFor([...sel])}>{gen.isPending ? "Generating…" : "Generate questions"}</Btn>
            <Btn kind="sec sm" icon="check" disabled={save.isPending || gen.isPending} onClick={publish}>Publish</Btn>
          </>
        ) : missing.length > 0 ? (
          <Btn kind="sec sm" icon="sparkles" disabled={gen.isPending} onClick={() => generateFor(missing.map((r) => r.id))}>
            {gen.isPending ? "Generating…" : `Generate missing (${missing.length})`}
          </Btn>
        ) : null}
      </div>
      <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
        {list.isError ? <ErrorState error={list.error} retry={() => list.refetch()} /> : !list.data ? <Loading /> : rows.length === 0 ? <Empty title="No items match" /> : (
          <div className="twrap">
            <table className="tbl">
              <thead><tr><th style={{ width: 36 }} /><th>Text</th><th>Lang</th><th>Type</th><th>Meaning (other language)</th><th>Category</th><th>Level</th><th>Questions</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const on = sel.has(r.id);
                  const other = r.lang === "EN" ? r.meaningBn : r.meaningEn;
                  return (
                    <tr key={r.id} className="click" style={on ? { background: "#F4FAF8" } : undefined} onClick={() => router.push(`/admin/items/${r.id}`)}>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button type="button" role="checkbox" aria-checked={on} aria-label={`Select ${r.text}`} className={`check${on ? " on" : ""}`} style={{ width: 18, height: 18, borderRadius: 5 }}
                          onClick={() => setSel((s) => { const n = new Set(s); if (on) n.delete(r.id); else n.add(r.id); return n; })}>{on && <Icon name="check" size={11} color="#fff" sw={3} />}</button>
                      </td>
                      <td><BnText s={r.text} b /></td>
                      <td><LangTag l={r.lang} /></td>
                      <td><span className="cap" style={{ fontWeight: 700, fontSize: 11 }}>{r.type}</span></td>
                      <td className={`ell${r.lang === "EN" ? " bn" : ""}`} style={{ color: "var(--ink-2)" }}>{other}</td>
                      <td>{r.category?.nameEn ?? "—"}</td>
                      <td>{cap1(r.difficulty)}</td>
                      <td className="qdots nowrap">{Array.from({ length: Math.min(5, r.questionCount) }, (_, i) => <i key={i} />)}{r.questionCount ? "" : "—"}<span className="cap"> {r.questionCount}</span></td>
                      <td><StatusTag s={r.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="row between" style={{ padding: "12px 16px" }}>
          <span className="cap">Page {cursors.length} · {rows.length} shown</span>
          <div className="row g6">
            <button type="button" className="chip" disabled={cursors.length < 2} aria-label="Previous page" onClick={() => setCursors((c) => c.slice(0, -1))}>‹</button>
            <button type="button" className="chip" disabled={!list.data?.nextCursor} aria-label="Next page" onClick={() => setCursors((c) => [...c, list.data!.nextCursor!])}>›</button>
          </div>
        </div>
      </div>
    </APage>
  );
}

export default function ItemsPage() {
  return <Suspense fallback={<Loading />}><Items /></Suspense>;
}
