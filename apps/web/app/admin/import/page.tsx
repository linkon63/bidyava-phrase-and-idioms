"use client";
/* A4 Idioms CSV Import — upload/paste → preview & client/server validate (dry run) → chunked import → summary. */
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import type { AdminImportResponse, AdminImportRowError, ImportMode } from "@phrase/shared/api";
import {
  IDIOM_CSV_HEADERS,
  SAMPLE_IDIOMS_CSV,
  chunkCsvRows,
  escapeCsvCell,
  parseAndValidateIdiomsCsv,
} from "@phrase/shared/csv";
import { APage, BnText, Btn, Kpi, LangTag, cap1 } from "@/components/admin";
import { Icon } from "@/components/icon";
import { Toggle, useToast } from "@/components/kit";
import { useAdminCategories, useAdminImport } from "@/lib/api/hooks";

type Filter = "ALL" | "ERR" | "OK";

interface ProgressState {
  phase: "validating" | "importing";
  chunkIndex: number;
  totalChunks: number;
  processedRows: number;
  totalRows: number;
}

const PREVIEW_PAGE_SIZE = 100;

export default function BulkImport() {
  const toast = useToast();
  const qc = useQueryClient();
  const imp = useAdminImport();
  const cats = useAdminCategories();
  const fileRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  const [csv, setCsv] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<ImportMode>("SKIP_EXISTING");
  const [publish, setPublish] = useState(false);
  const [check, setCheck] = useState<AdminImportResponse | null>(null);
  const [done, setDone] = useState<AdminImportResponse | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [page, setPage] = useState(1);

  const validCategoryMap = useMemo(() => {
    if (!cats.data?.items) return undefined;
    const m = new Map<string, string>();
    for (const c of cats.data.items) {
      m.set(c.slug.toLowerCase(), c.id);
      m.set(c.nameEn.toLowerCase(), c.id);
    }
    return m;
  }, [cats.data]);

  const parsed = useMemo(() => {
    if (!csv.trim()) return null;
    return parseAndValidateIdiomsCsv(csv, {
      defaultStatus: publish ? "PUBLISHED" : "DRAFT",
      validCategories: validCategoryMap,
    });
  }, [csv, publish, validCategoryMap]);

  const activeErrors = useMemo(() => {
    const map = new Map<number, AdminImportRowError[]>();
    const addList = (list: AdminImportRowError[]) => {
      for (const e of list) {
        const arr = map.get(e.row) ?? [];
        if (!arr.some((x) => x.message === e.message && x.field === e.field)) arr.push(e);
        map.set(e.row, arr);
      }
    };
    if (done) addList(done.errors);
    else if (check) addList(check.errors);
    else if (parsed) addList(parsed.errors);
    return map;
  }, [done, check, parsed]);

  const rows = parsed?.rows ?? [];
  const filteredRows = useMemo(
    () =>
      rows.filter((r) => {
        const hasErr = activeErrors.has(r.rowNumber);
        if (filter === "ERR") return hasErr;
        if (filter === "OK") return !hasErr;
        return true;
      }),
    [rows, activeErrors, filter],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PREVIEW_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * PREVIEW_PAGE_SIZE, safePage * PREVIEW_PAGE_SIZE);

  const clientErrorRowCount = parsed ? parsed.totalRows - parsed.validRows.length : 0;
  const displayErrorRowCount = (done ?? check) ? activeErrors.size : clientErrorRowCount;
  const displayValidRowCount = Math.max(0, (parsed?.totalRows ?? 0) - displayErrorRowCount);

  const step = done ? 3 : check ? 2 : 1;
  const busy = progress !== null || imp.isPending;

  const resetAll = () => {
    cancelRef.current = false;
    setCsv("");
    setName("");
    setCheck(null);
    setDone(null);
    setCancelled(false);
    setProgress(null);
    setFilter("ALL");
    setPage(1);
  };

  const loadCsv = (text: string, fileName: string) => {
    if (!text.trim()) {
      toast({ title: "CSV file is empty", icon: "x" });
      return;
    }
    cancelRef.current = false;
    setCsv(text);
    setName(fileName);
    setCheck(null);
    setDone(null);
    setCancelled(false);
    setFilter("ALL");
    setPage(1);
  };

  const handleFile = (fl: File | undefined) => {
    if (!fl) return;
    const isCsvName = fl.name.toLowerCase().endsWith(".csv");
    const isCsvMime = !fl.type || ["text/csv", "text/plain", "application/csv", "application/vnd.ms-excel"].includes(fl.type);
    if (!isCsvName && !isCsvMime) {
      toast({ title: "Please choose a valid .csv file", icon: "x" });
      return;
    }
    fl.text().then((t) => loadCsv(t, fl.name)).catch(() => toast({ title: "Could not read CSV file", icon: "x" }));
  };

  const download = (text: string, fn: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8;" }));
    a.download = fn;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const downloadErrorsCsv = (errs: AdminImportRowError[]) => {
    const lines = [
      ["row", "idiom", "field", "message"].join(","),
      ...errs.map((e) => [String(e.row), escapeCsvCell(e.idiom ?? ""), escapeCsvCell(e.field ?? ""), escapeCsvCell(e.message)].join(",")),
    ];
    download(lines.join("\n") + "\n", "idiom-import-errors.csv");
  };

  const runChunked = async (dryRun: boolean) => {
    if (!parsed || parsed.fatalErrors.length > 0 || parsed.totalRows === 0) return;

    cancelRef.current = false;
    setCancelled(false);
    const chunks = chunkCsvRows(csv, dryRun ? 500 : 200);
    const agg: AdminImportResponse = {
      total: 0,
      inserted: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      dryRun,
      mode,
      errors: [],
    };

    try {
      let processed = 0;
      for (let i = 0; i < chunks.length; i++) {
        if (cancelRef.current) {
          setCancelled(true);
          break;
        }
        const chunk = chunks[i];
        setProgress({
          phase: dryRun ? "validating" : "importing",
          chunkIndex: i + 1,
          totalChunks: chunks.length,
          processedRows: processed,
          totalRows: parsed.totalRows,
        });

        const res = await imp.mutateAsync({
          csv: chunk.csv,
          mode,
          publish,
          dryRun,
          rowOffset: 0,
        });

        agg.total += res.total;
        agg.inserted += res.inserted;
        agg.created += res.created;
        agg.updated += res.updated;
        agg.skipped += res.skipped;
        agg.failed += res.failed;

        for (const err of res.errors) {
          const origRow = err.row >= 2 ? (chunk.rowMap[err.row] ?? err.row + chunk.rowOffset) : err.row;
          agg.errors.push({ ...err, row: origRow });
        }

        processed += chunk.rowCount;
        setProgress({
          phase: dryRun ? "validating" : "importing",
          chunkIndex: i + 1,
          totalChunks: chunks.length,
          processedRows: processed,
          totalRows: parsed.totalRows,
        });
      }

      agg.errors.sort((a, b) => a.row - b.row);

      if (dryRun) {
        if (!cancelRef.current) {
          setCheck(agg);
          setFilter(agg.errors.length > 0 ? "ERR" : "ALL");
          setPage(1);
        }
      } else {
        setDone(agg);
        setFilter(agg.errors.length > 0 ? "ERR" : "ALL");
        setPage(1);
        await qc.invalidateQueries({ queryKey: ["admin"] });
        if (cancelRef.current) {
          toast({
            title: "Import stopped mid-batch",
            body: `${agg.inserted} inserted, ${agg.updated} updated before cancellation`,
            icon: "info",
          });
        } else {
          toast({
            title: `Import complete: ${agg.inserted} inserted, ${agg.updated} updated`,
            body: agg.skipped || agg.failed ? `${agg.skipped} skipped · ${agg.failed} failed` : undefined,
            icon: "check",
          });
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Request failed";
      toast({ title: dryRun ? "Validation failed" : "Import failed", body: msg, icon: "x" });
    } finally {
      setProgress(null);
    }
  };

  const Step = ({ i, l }: { i: number; l: string }) => (
    <div className={`step${step > i ? " done" : step === i ? " on" : ""}`}>
      <i>{step > i ? "✓" : i}</i>
      {l}
    </div>
  );

  return (
    <APage
      crumb="Content / Items / Import Idioms"
      title="Import Idioms"
      actions={
        <>
          <Link href="/admin/items" className="btn ghost">
            <Icon name="left" size={16} />
            Back to Items
          </Link>
          <Btn kind="sec" icon="download" onClick={() => download(SAMPLE_IDIOMS_CSV, "idioms-sample.csv")}>
            Download Sample CSV
          </Btn>
        </>
      }
    >
      <div className="panel row g20" style={{ padding: "16px 22px", flexDirection: "row", alignItems: "center" }}>
        <Step i={1} l="Upload CSV" />
        <span style={{ flex: 1, height: 2, background: step > 1 ? "var(--ok)" : "var(--line)" }} />
        <Step i={2} l="Preview & Validate" />
        <span style={{ flex: 1, height: 2, background: step > 2 ? "var(--ok)" : "var(--line)" }} />
        <Step i={3} l="Import Summary" />
      </div>

      <div
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFile(e.dataTransfer.files[0]);
        }}
      >
        <div className="icotile" style={{ width: 52, height: 52, background: "#fff" }}>
          <Icon name="file" size={26} color="var(--brand)" />
        </div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="h3 clamp1">{name || "Drop an idioms CSV file here"}</div>
          <div className="cap">
            {csv
              ? `${parsed?.totalRows ?? 0} data rows · ${(new Blob([csv]).size / 1024).toFixed(1)} KB`
              : "Required columns: idiom (or text), lang (EN/BN), meaning_en, meaning_bn"}
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {csv && (
          <Btn kind="ghost sm" icon="x" disabled={busy} onClick={resetAll}>
            Clear
          </Btn>
        )}
        <Btn kind="sec sm" icon="upload" disabled={busy} onClick={() => fileRef.current?.click()}>
          {csv ? "Replace file" : "Choose CSV file"}
        </Btn>
      </div>

      {!csv && (
        <div className="panel">
          <div className="row between wrap g8">
            <div className="h3">Paste CSV or review column schema</div>
            <span className="cap">Existing idioms are matched by the unique <code>idiom</code> field</span>
          </div>
          <textarea
            className="area"
            rows={5}
            style={{ width: "100%", border: 0, boxShadow: "0 0 0 1px var(--line) inset", borderRadius: 12, padding: 12, font: "inherit", fontSize: 13 }}
            placeholder={`Paste CSV starting with:\n${IDIOM_CSV_HEADERS.join(",")}`}
            aria-label="CSV text"
            onChange={(e) => {
              if (e.target.value.trim()) loadCsv(e.target.value, "Pasted CSV");
            }}
          />
          <div className="cap" style={{ lineHeight: 1.55 }}>
            <b>Required:</b> <code>idiom</code> (or <code>text</code>), <code>lang</code> (<code>EN</code> | <code>BN</code>), <code>meaning_en</code>, <code>meaning_bn</code> ·{" "}
            <b>Optional:</b> <code>type</code> (<code>IDIOM</code> | <code>PHRASE</code> | <code>PROVERB</code>), <code>difficulty</code> (<code>BEGINNER</code> | <code>INTERMEDIATE</code> | <code>ADVANCED</code>),{" "}
            <code>category</code>, <code>example</code>, <code>example_translation</code>, <code>explanation</code>, <code>origin</code>, <code>pronunciation</code>, <code>status</code> (<code>DRAFT</code> | <code>PUBLISHED</code> | <code>ARCHIVED</code>).
          </div>
        </div>
      )}

      {parsed && parsed.fatalErrors.length > 0 && (
        <div className="panel" role="alert" style={{ background: "#FFF5F4", boxShadow: "0 0 0 1px var(--bad) inset" }}>
          <div className="row g8">
            <Icon name="x" size={18} color="var(--bad)" sw={2.5} />
            <div className="h3" style={{ color: "var(--bad-ink)" }}>CSV format or header errors</div>
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: "var(--bad-ink)", fontSize: 13.5, lineHeight: 1.55 }}>
            {parsed.fatalErrors.map((e, i) => (
              <li key={i}>
                Row {e.row}{e.field ? ` (${e.field})` : ""}: {e.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {csv && parsed && parsed.fatalErrors.length === 0 && (
        <>
          <div className="panel">
            <div className="row between wrap g12">
              <div>
                <div className="h3">Import Mode</div>
                <div className="cap">Existing idioms are identified using the unique <code>idiom</code> text (case-insensitive)</div>
              </div>
              <label className="row g8 cap" style={{ color: "var(--ink)" }}>
                <Toggle
                  on={publish}
                  onChange={(v) => {
                    if (busy || done) return;
                    setPublish(v);
                    setCheck(null);
                  }}
                  label="Publish valid rows immediately"
                />
                Publish valid rows immediately
              </label>
            </div>

            <div className="import-mode-grid" role="radiogroup" aria-label="Import mode">
              <button
                type="button"
                role="radio"
                aria-checked={mode === "SKIP_EXISTING"}
                disabled={busy || !!done}
                className={`import-mode${mode === "SKIP_EXISTING" ? " on" : ""}`}
                onClick={() => {
                  setMode("SKIP_EXISTING");
                  setCheck(null);
                }}
              >
                <div className="row between" style={{ width: "100%" }}>
                  <b style={{ fontSize: 14.5 }}>Skip Existing</b>
                  {mode === "SKIP_EXISTING" && <span className="tag ok">Selected</span>}
                </div>
                <span className="cap">Skip idioms that already exist in the database and import only new records.</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={mode === "SYNC_EXISTING"}
                disabled={busy || !!done}
                className={`import-mode${mode === "SYNC_EXISTING" ? " on" : ""}`}
                onClick={() => {
                  setMode("SYNC_EXISTING");
                  setCheck(null);
                }}
              >
                <div className="row between" style={{ width: "100%" }}>
                  <b style={{ fontSize: 14.5 }}>Sync Existing</b>
                  {mode === "SYNC_EXISTING" && <span className="tag ok">Selected</span>}
                </div>
                <span className="cap">Update existing idioms with CSV data and insert new idioms.</span>
              </button>
            </div>
          </div>

          {progress && (
            <div className="panel" aria-live="polite">
              <div className="row between wrap g10">
                <div>
                  <div className="h3">
                    {progress.phase === "validating" ? "Validating CSV chunks…" : "Importing idioms…"}
                  </div>
                  <div className="cap">
                    Chunk {progress.chunkIndex} of {progress.totalChunks} · {progress.processedRows.toLocaleString("en-US")} / {progress.totalRows.toLocaleString("en-US")} rows processed
                  </div>
                </div>
                <Btn kind="sec sm" icon="x" onClick={() => { cancelRef.current = true; }}>
                  Cancel
                </Btn>
              </div>
              <progress className="import-progress" max={Math.max(1, progress.totalRows)} value={progress.processedRows} />
            </div>
          )}

          {!check && !done && !progress && (
            <div className="row g16 wrap" style={{ alignItems: "stretch" }}>
              <div style={{ flex: "1 1 160px" }}><Kpi label="Total Rows" value={parsed.totalRows} /></div>
              <div style={{ flex: "1 1 160px" }}><Kpi label="Client-Valid" value={parsed.validRows.length} color="var(--ok)" /></div>
              <div style={{ flex: "1 1 160px" }}><Kpi label="Row Errors" value={clientErrorRowCount} color="var(--bad)" /></div>
              <div className="row g8" style={{ alignItems: "center" }}>
                {parsed.errors.length > 0 && (
                  <Btn kind="sec" icon="download" onClick={() => downloadErrorsCsv(parsed.errors)}>
                    Download Errors CSV
                  </Btn>
                )}
                <Btn icon="check" disabled={busy || parsed.totalRows === 0} onClick={() => runChunked(true)}>
                  Validate &amp; Preview
                </Btn>
              </div>
            </div>
          )}

          {check && !done && !progress && (
            <div className="col g12">
              <div className="agrid k5">
                <Kpi label="Total Rows" value={check.total} />
                <Kpi label="Will Insert" value={check.inserted} color="var(--ok)" />
                <Kpi label="Will Update" value={check.updated} color="var(--brand)" />
                <Kpi label="Will Skip" value={check.skipped} />
                <Kpi label="Failed" value={check.failed} color={check.failed ? "var(--bad)" : undefined} />
              </div>
              <div className="row between wrap g10">
                <span className="cap">
                  Dry-run complete using <b>{mode === "SKIP_EXISTING" ? "Skip Existing" : "Sync Existing"}</b> mode. Review the preview table below before confirming.
                </span>
                <div className="row g8 wrap">
                  {check.errors.length > 0 && (
                    <Btn kind="sec" icon="download" onClick={() => downloadErrorsCsv(check.errors)}>
                      Download Errors CSV ({check.errors.length})
                    </Btn>
                  )}
                  <Btn kind="sec" icon="rotate" disabled={busy} onClick={() => runChunked(true)}>
                    Re-validate
                  </Btn>
                  <Btn icon="upload" disabled={busy || check.inserted + check.updated === 0} onClick={() => runChunked(false)}>
                    Confirm Import ({check.inserted + check.updated} rows)
                  </Btn>
                </div>
              </div>
            </div>
          )}

          {done && (
            <div className="col g12">
              <div className="agrid k5">
                <Kpi label="Total Rows" value={done.total} />
                <Kpi label="Inserted" value={done.inserted} color="var(--ok)" />
                <Kpi label="Updated" value={done.updated} color="var(--brand)" />
                <Kpi label="Skipped" value={done.skipped} />
                <Kpi label="Failed" value={done.failed} color={done.failed ? "var(--bad)" : undefined} />
              </div>
              <div className="panel row between wrap g12" style={{ flexDirection: "row", alignItems: "center" }}>
                <div className="col" style={{ gap: 2 }}>
                  <div className="h3">
                    {cancelled ? "Import stopped early" : "Import completed"} ({done.mode === "SKIP_EXISTING" ? "Skip Existing" : "Sync Existing"})
                  </div>
                  <div className="cap">
                    {done.inserted} inserted · {done.updated} updated · {done.skipped} skipped · {done.failed} failed out of {done.total} rows processed
                  </div>
                </div>
                <div className="row g8 wrap">
                  {done.errors.length > 0 && (
                    <Btn kind="sec" icon="download" onClick={() => downloadErrorsCsv(done.errors)}>
                      Download Errors CSV ({done.errors.length})
                    </Btn>
                  )}
                  <Btn kind="sec" icon="rotate" onClick={resetAll}>
                    Import Another File
                  </Btn>
                  <Link href="/admin/items" className="btn">
                    <Icon name="book" size={16} />
                    View Idioms
                  </Link>
                </div>
              </div>
            </div>
          )}

          {rows.length > 0 && (
            <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
              <div className="row between wrap g8" style={{ padding: "12px 16px" }}>
                <div className="row g8 wrap">
                  {([
                    ["ALL", `All ${rows.length}`],
                    ["OK", `Valid ${displayValidRowCount}`],
                    ["ERR", `Errors ${displayErrorRowCount}`],
                  ] as [Filter, string][]).map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      className={`chip${filter === k ? " on" : ""}`}
                      onClick={() => {
                        setFilter(k);
                        setPage(1);
                      }}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <span className="cap">
                  Showing {filteredRows.length === 0 ? 0 : (safePage - 1) * PREVIEW_PAGE_SIZE + 1}–{Math.min(safePage * PREVIEW_PAGE_SIZE, filteredRows.length)} of {filteredRows.length} rows
                </span>
              </div>

              <div className="twrap sticky" tabIndex={0} role="region" aria-label="CSV preview and validation errors">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Status</th>
                      <th>Idiom</th>
                      <th>Lang</th>
                      <th>Type</th>
                      <th>Meaning (EN)</th>
                      <th>Meaning (BN)</th>
                      <th>Difficulty</th>
                      <th>Category</th>
                      <th>Example</th>
                      <th>Validation Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td colSpan={11} style={{ textAlign: "center", color: "var(--ink-3)", padding: 24 }}>
                          No rows match this filter.
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((r) => {
                        const rowErrs = activeErrors.get(r.rowNumber) ?? [];
                        const errText = rowErrs.map((e) => (e.field ? `${e.field}: ${e.message}` : e.message)).join("; ");
                        const hasErr = rowErrs.length > 0;
                        return (
                          <tr key={r.rowNumber} className={hasErr ? "err" : ""}>
                            <td className="cap">{r.rowNumber}</td>
                            <td>
                              <Icon name={hasErr ? "x" : "check"} size={15} color={hasErr ? "var(--bad)" : "var(--ok)"} sw={3} />
                            </td>
                            <td>
                              <div className="row g6 wrap">
                                {r.idiom ? <BnText s={r.idiom} b /> : <span style={{ color: "var(--bad)" }}>— empty —</span>}
                                {r.isDuplicateInFile && <span className="tag warn">Duplicate</span>}
                              </div>
                            </td>
                            <td>{r.lang === "EN" || r.lang === "BN" ? <LangTag l={r.lang} /> : <span style={{ color: "var(--bad)" }}>{r.lang || "—"}</span>}</td>
                            <td><span className="cap" style={{ fontWeight: 700, fontSize: 11 }}>{r.type}</span></td>
                            <td className="ell" title={r.meaningEn}>{r.meaningEn || <span style={{ color: "var(--bad)" }}>— empty —</span>}</td>
                            <td className="bn ell" title={r.meaningBn}>{r.meaningBn || <span style={{ color: "var(--bad)" }}>— empty —</span>}</td>
                            <td>{cap1(r.difficulty)}</td>
                            <td>{r.category || "—"}</td>
                            <td className="ell" title={r.example}>{r.example || "—"}</td>
                            <td style={{ color: "var(--bad)", fontWeight: 600, fontSize: 12.5 }}>{errText}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="row between" style={{ padding: "12px 16px" }}>
                  <span className="cap">Page {safePage} of {totalPages}</span>
                  <div className="row g6">
                    <button
                      type="button"
                      className="chip"
                      disabled={safePage <= 1}
                      aria-label="Previous preview page"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="chip"
                      disabled={safePage >= totalPages}
                      aria-label="Next preview page"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      ›
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </APage>
  );
}
