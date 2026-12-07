"use client";
/* A3 Item editor — both meanings, examples, classification, cross-language equivalents, audio, status. /admin/items/new creates. */
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminItemBody, ItemRef, ItemType, Lang } from "@phrase/shared/api";
import { APage, BnText, Btn, Choice, Field, LEVELS, LangTag, StatusTag } from "@/components/admin";
import { Icon } from "@/components/icon";
import { ErrorState, Loading, useToast } from "@/components/kit";
import { useAdminCategories, useAdminGenerate, useAdminItem, useAdminItems, useAdminSaveItem } from "@/lib/api/hooks";
import { itemToBody } from "../body";

const BLANK: AdminItemBody = { type: "IDIOM", lang: "EN", text: "", meaningEn: "", meaningBn: "", difficulty: "BEGINNER", status: "DRAFT", examples: [{ sentence: "", translation: "" }], equivalentIds: [] };

export default function ItemEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const toast = useToast();
  const q = useAdminItem(id);
  const cats = useAdminCategories();
  const save = useAdminSaveItem();
  const gen = useAdminGenerate();
  const [b, setB] = useState<AdminItemBody>(BLANK);
  const [eqs, setEqs] = useState<ItemRef[]>([]);
  const [find, setFind] = useState("");
  const other: Lang = b.lang === "EN" ? "BN" : "EN";
  const hits = useAdminItems({ q: find || undefined, lang: other, limit: 6 });

  useEffect(() => { if (q.data) { setB(itemToBody(q.data)); setEqs(q.data.equivalents); } }, [q.data]);
  const set = <K extends keyof AdminItemBody>(k: K, v: AdminItemBody[K]) => setB((x) => ({ ...x, [k]: v }));
  const ex = b.examples ?? [];

  const submit = (status: AdminItemBody["status"]) => {
    if (!b.text.trim() || !b.meaningEn.trim() || !b.meaningBn.trim()) { toast({ title: "Text and both meanings are required", icon: "x" }); return; }
    const body = { ...b, status, examples: ex.filter((e) => e.sentence.trim()), equivalentIds: eqs.map((e) => e.id) };
    save.mutate({ id: isNew ? undefined : id, body }, {
      onSuccess: async (r) => {
        if (status === "PUBLISHED" && r.questionCount === 0) {
          await gen.mutateAsync({ itemIds: [r.id], status: "PUBLISHED", skipExisting: true }).catch(() => undefined);
        }
        toast({ title: status === "PUBLISHED" ? "Published" : "Draft saved", icon: "check" });
        if (isNew) router.replace(`/admin/items/${r.id}`);
      },
      onError: (e) => toast({ title: "Could not save", body: e.message, icon: "x" }),
    });
  };

  if (!isNew && q.isError) return <APage crumb="Content / Items / Edit" title="Item"><ErrorState error={q.error} retry={() => q.refetch()} /></APage>;
  if (!isNew && !q.data) return <APage crumb="Content / Items / Edit" title="Item"><Loading /></APage>;

  return (
    <APage crumb={`Content / Items / ${isNew ? "New" : "Edit"}`}
      title={<><BnText s={b.text || "New item"} />{!isNew && q.data && <StatusTag s={q.data.status} />}</>}
      actions={<>{!isNew && q.data && <a className="btn ghost" href={`/learn/${q.data.slug}`} target="_blank" rel="noreferrer"><Icon name="eye" size={16} />Preview</a>}
        <Btn kind="sec" disabled={save.isPending} onClick={() => submit("DRAFT")}>Save draft</Btn>
        <Btn icon="check" disabled={save.isPending} onClick={() => submit("PUBLISHED")}>Publish</Btn></>}>
      <div className="acols">
        <div className="col g16" style={{ flex: 1.5 }}>
          <div className="panel">
            <div className="h3">Basics</div>
            <div className="row g16 wrap">
              <Field label="Text" style={{ flex: "1 1 220px" }}><input className={`input${b.lang === "BN" ? " bn" : ""}`} value={b.text} onChange={(e) => set("text", e.target.value)} /></Field>
              <Field label="Language" style={{ width: 170 }}><Choice<Lang> label="Language" value={b.lang} onChange={(v) => { set("lang", v); setEqs([]); }} options={[["EN", "English"], ["BN", "বাংলা"]]} /></Field>
              <Field label="Type" style={{ width: 160 }}>
                <select className="input" value={b.type} onChange={(e) => set("type", e.target.value as ItemType)}>
                  <option value="IDIOM">Idiom</option><option value="PHRASE">Phrase</option><option value="PROVERB">Proverb / বাগধারা</option>
                </select>
              </Field>
            </div>
            <div className="row g16 wrap">
              <Field label="Meaning — বাংলা" style={{ flex: "1 1 240px" }}><textarea className="area bn" rows={3} value={b.meaningBn} onChange={(e) => set("meaningBn", e.target.value)} /></Field>
              <Field label="Meaning — English" style={{ flex: "1 1 240px" }}><textarea className="area" rows={3} value={b.meaningEn} onChange={(e) => set("meaningEn", e.target.value)} /></Field>
            </div>
            <div className="row g16 wrap">
              <Field label="Pronunciation" style={{ flex: "1 1 200px" }}><input className="input" value={b.pronunciation ?? ""} onChange={(e) => set("pronunciation", e.target.value || null)} /></Field>
              <Field label="Origin" style={{ flex: "2 1 260px" }}><input className="input" value={b.origin ?? ""} onChange={(e) => set("origin", e.target.value || null)} /></Field>
            </div>
            <Field label="Explanation"><textarea className="area" rows={2} value={b.explanation ?? ""} onChange={(e) => set("explanation", e.target.value || null)} /></Field>
          </div>
          <div className="panel">
            <div className="row between"><div className="h3">Examples</div>
              <button type="button" className="cap brand-t row g4" style={{ fontWeight: 700 }} onClick={() => set("examples", [...ex, { sentence: "", translation: "" }])}><Icon name="plus" size={14} />Add example</button></div>
            {ex.map((e, i) => (
              <div key={i} className="row g12" style={{ alignItems: "flex-start" }}>
                <span className="handle" style={{ paddingTop: 12 }}>⋮⋮</span>
                <div className="field grow col g6">
                  <textarea className={`area${isBnLang(b.lang)}`} rows={2} aria-label={`Example ${i + 1}`} value={e.sentence} onChange={(v) => set("examples", ex.map((x, j) => (j === i ? { ...x, sentence: v.target.value } : x)))} />
                  <textarea className={`area${isBnLang(other)}`} rows={1} aria-label={`Example ${i + 1} translation`} placeholder="Translation" value={e.translation ?? ""} onChange={(v) => set("examples", ex.map((x, j) => (j === i ? { ...x, translation: v.target.value } : x)))} />
                </div>
                <button type="button" className="iconbtn" aria-label={`Remove example ${i + 1}`} onClick={() => set("examples", ex.filter((_, j) => j !== i))}><Icon name="trash" size={16} color="var(--ink-3)" /></button>
              </div>
            ))}
          </div>
        </div>
        <div className="col g16" style={{ flex: 1 }}>
          <div className="panel">
            <div className="h3">Classification</div>
            <Field label="Category">
              <select className="input" value={b.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value || null)}>
                <option value="">— None —</option>{cats.data?.items.map((c) => <option key={c.id} value={c.id}>{c.nameEn} · {c.nameBn}</option>)}
              </select>
            </Field>
            <Field label="Difficulty"><Choice label="Difficulty" value={b.difficulty ?? "BEGINNER"} onChange={(v) => set("difficulty", v)} options={LEVELS} /></Field>
          </div>
          <div className="panel">
            <div className="h3">Cross-language equivalents</div>
            {eqs.map((e) => (
              <div key={e.id} className="row g10 card flat" style={{ padding: "10px 12px" }}>
                <LangTag l={e.lang} /><span className="grow"><BnText s={e.text} b /></span>
                <button type="button" className="iconbtn" aria-label={`Unlink ${e.text}`} onClick={() => setEqs((x) => x.filter((y) => y.id !== e.id))}><Icon name="x" size={14} color="var(--ink-3)" /></button>
              </div>
            ))}
            <label className="ainput"><Icon name="search" size={15} /><input value={find} onChange={(e) => setFind(e.target.value)} placeholder={`Link a ${other === "BN" ? "বাংলা" : "English"} item…`} /></label>
            {find && (hits.data?.items ?? []).filter((h) => !eqs.some((e) => e.id === h.id)).slice(0, 5).map((h) => (
              <button key={h.id} type="button" className="row g8 li" style={{ textAlign: "left" }} onClick={() => { setEqs((x) => [...x, h]); setFind(""); }}>
                <Icon name="plus" size={14} color="var(--brand)" /><BnText s={h.text} b /><span className="cap ell grow">{h.lang === "EN" ? h.meaningBn : h.meaningEn}</span>
              </button>
            ))}
          </div>
          <div className="panel">
            <div className="h3">Audio</div>
            {b.audioUrl ? <audio controls src={b.audioUrl} style={{ width: "100%" }} /> : <div className="cap">No audio yet — the app falls back to device text-to-speech.</div>}
            <Field label="Audio URL"><input className="input" value={b.audioUrl ?? ""} placeholder="https://…" onChange={(e) => set("audioUrl", e.target.value || null)} /></Field>
          </div>
        </div>
      </div>
    </APage>
  );
}

const isBnLang = (l: Lang) => (l === "BN" ? " bn" : "");
