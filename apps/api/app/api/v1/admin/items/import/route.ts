import { AdminImportBody, ImportMode } from "@phrase/shared/api";
import { errors, json, readJson, route } from "@/lib/http";
import { requireStaff } from "@/lib/session";
import { importItemsCsv } from "@/lib/services/admin";

/** JSON `{ csv, mode?, publish?, dryRun?, rowOffset? }` or multipart form-data with `file` (+ optional mode / publish / dryRun / rowOffset fields). */
export const POST = route(async (req) => {
  await requireStaff(req);
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("multipart/form-data")) {
    const fd = await req.formData();
    const file = fd.get("file");
    if (!file || typeof file === "string") throw errors.badRequest("Missing `file` field");
    const flag = (k: string) => ["1", "true", "on", "yes"].includes(String(fd.get(k) ?? "").toLowerCase());
    const rawMode = fd.get("mode");
    let mode: ImportMode | undefined;
    if (rawMode !== null && String(rawMode).trim() !== "") {
      const parsedMode = ImportMode.safeParse(String(rawMode).trim().toUpperCase());
      if (!parsedMode.success) throw errors.badRequest("Invalid `mode` (must be SKIP_EXISTING or SYNC_EXISTING)");
      mode = parsedMode.data;
    }
    const rawOffset = fd.get("rowOffset");
    let rowOffset: number | undefined;
    if (rawOffset !== null && String(rawOffset).trim() !== "") {
      const n = Number(rawOffset);
      if (!Number.isInteger(n) || n < 0) throw errors.badRequest("Invalid `rowOffset`");
      rowOffset = n;
    }
    return json(await importItemsCsv(await file.text(), { mode, publish: flag("publish"), dryRun: flag("dryRun"), rowOffset }));
  }
  const b = await readJson(req, AdminImportBody);
  return json(await importItemsCsv(b.csv, { mode: b.mode, publish: b.publish, dryRun: b.dryRun, rowOffset: b.rowOffset }));
});
