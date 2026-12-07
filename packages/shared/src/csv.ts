import type { AdminImportRowError, ContentStatus, Difficulty, ItemType, Lang } from "./api";

export const IDIOM_CSV_HEADERS = [
  "idiom",
  "lang",
  "type",
  "meaning_en",
  "meaning_bn",
  "difficulty",
  "category",
  "example",
  "example_translation",
  "explanation",
  "origin",
  "pronunciation",
  "status",
] as const;

export const SAMPLE_IDIOMS_CSV = [
  IDIOM_CSV_HEADERS.join(","),
  'Break the ice,EN,IDIOM,To start a conversation and make people feel relaxed,আড়ষ্টতা কাটানো; আলাপ শুরু করে পরিবেশ সহজ করা,BEGINNER,easy,Rafi told a joke to break the ice at the meeting.,মিটিংয়ের আড়ষ্টতা কাটাতে রাফি একটা কৌতুক বলল।,"Used when easing tension in a new group.",From ships breaking frozen water to open a path.,/breɪk ði aɪs/,DRAFT',
  '"Once in a blue moon",EN,IDIOM,"Very rarely, almost never",কালেভদ্রে; খুব কম ঘটে এমন,INTERMEDIATE,medium,"My cousin from Sylhet visits us once in a blue moon, usually in winter.",সিলেটের চাচাতো ভাই কালেভদ্রে আমাদের বাসায় আসে।,"Describes events that happen only occasionally.","A blue moon is a rare second full moon in one month.",,DRAFT',
  'অকালকুষ্মাণ্ড,BN,IDIOM,A completely worthless or good-for-nothing person,অপদার্থ ব্যক্তি; যে কোনো কাজে আসে না,ADVANCED,hard,এমন অকালকুষ্মাণ্ড লোক দিয়ে কোনো কাজ হবে না।,Nothing useful can be done by such a worthless person.,ব্যঙ্গাত্মক অর্থে অদক্ষ বা অকর্মণ্য মানুষকে বোঝাতে ব্যবহৃত হয়।,পৌরাণিক ও প্রচলিত বাংলা বাগধারা।,,DRAFT',
].join("\n") + "\n";

const LANG_VALUES = new Set<string>(["EN", "BN"]);
const TYPE_VALUES = new Set<string>(["IDIOM", "PHRASE", "PROVERB"]);
const DIFFICULTY_VALUES = new Set<string>(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
const STATUS_VALUES = new Set<string>(["DRAFT", "PUBLISHED", "ARCHIVED"]);

export function normalizeIdiomKey(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export interface CsvRecord {
  rowNumber: number;
  cells: string[];
}

export interface StrictCsvParseResult {
  records: CsvRecord[];
  formatError?: { row: number; message: string };
}

/**
 * RFC-4180 CSV parser that preserves 1-based physical line numbers for every record
 * across blank lines and multiline quoted fields, and rejects unclosed quotes.
 */
export function parseCsvStrict(input: string): StrictCsvParseResult {
  const src = input.replace(/^\uFEFF/, "");
  const records: CsvRecord[] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let line = 1;
  let recordStartLine = 1;
  let quoteStartLine = 1;
  let hasContentInRecord = false;

  const pushRecord = () => {
    row.push(cell);
    if (row.some((c) => c.trim() !== "")) {
      records.push({ rowNumber: recordStartLine, cells: row });
    }
    row = [];
    cell = "";
    hasContentInRecord = false;
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (!hasContentInRecord && row.length === 0 && cell === "") {
      recordStartLine = line;
      hasContentInRecord = true;
    }

    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\r") {
          if (src[i + 1] === "\n") i++;
          cell += "\n";
          line++;
        } else if (ch === "\n") {
          cell += "\n";
          line++;
        } else {
          cell += ch;
        }
      }
      continue;
    }

    if (ch === '"') {
      if (cell.length > 0) {
        // stray quote inside unquoted field — keep literal or fail? Treat unquoted stray quote as malformed
        return {
          records: [],
          formatError: { row: recordStartLine, message: "Malformed CSV: unexpected quote inside unquoted field" },
        };
      }
      inQuotes = true;
      quoteStartLine = line;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      pushRecord();
      line++;
      recordStartLine = line;
    } else {
      cell += ch;
    }
  }

  if (inQuotes) {
    return {
      records: [],
      formatError: { row: quoteStartLine, message: "Malformed CSV: unclosed quoted field" },
    };
  }

  if (cell !== "" || row.length > 0) {
    pushRecord();
  }

  return { records };
}

export interface ValidIdiomCsvRow {
  rowNumber: number;
  idiom: string;
  idiomKey: string;
  lang: Lang;
  type: ItemType;
  meaningEn: string;
  meaningBn: string;
  difficulty: Difficulty;
  status: ContentStatus;
  category: string;
  categoryId: string | null;
  example: string;
  exampleTranslation: string | null;
  explanation: string | null;
  origin: string | null;
  pronunciation: string | null;
}

export interface ParsedIdiomRow {
  rowNumber: number;
  idiom: string;
  idiomKey: string;
  lang: string;
  type: string;
  meaningEn: string;
  meaningBn: string;
  difficulty: string;
  category: string;
  example: string;
  exampleTranslation: string;
  explanation: string;
  origin: string;
  pronunciation: string;
  status: string;
  isDuplicateInFile: boolean;
  errors: AdminImportRowError[];
  valid?: ValidIdiomCsvRow;
}

export interface ParseAndValidateResult {
  header: string[];
  fatalErrors: AdminImportRowError[];
  rows: ParsedIdiomRow[];
  validRows: ValidIdiomCsvRow[];
  errors: AdminImportRowError[];
  totalRows: number;
}

export function parseAndValidateIdiomsCsv(
  csv: string,
  opts?: {
    defaultStatus?: ContentStatus;
    rowOffset?: number;
    validCategories?: Map<string, string>;
  },
): ParseAndValidateResult {
  const parsed = parseCsvStrict(csv);
  if (parsed.formatError) {
    const err: AdminImportRowError = {
      row: parsed.formatError.row + (opts?.rowOffset ?? 0),
      field: "format",
      message: parsed.formatError.message,
    };
    return { header: [], fatalErrors: [err], rows: [], validRows: [], errors: [err], totalRows: 0 };
  }

  if (parsed.records.length < 2) {
    const err: AdminImportRowError = {
      row: 1,
      field: "format",
      message: "CSV must include a header row and at least one data row",
    };
    return { header: [], fatalErrors: [err], rows: [], validRows: [], errors: [err], totalRows: 0 };
  }

  const header = parsed.records[0].cells.map((h) => h.trim().toLowerCase());
  const fatalErrors: AdminImportRowError[] = [];

  // Check duplicate headers
  const seenHeaders = new Set<string>();
  for (const h of header) {
    if (!h) {
      fatalErrors.push({ row: 1, field: "header", message: "header contains an empty column name" });
      continue;
    }
    if (seenHeaders.has(h)) {
      fatalErrors.push({ row: 1, field: h, message: `duplicate column "${h}"` });
    }
    seenHeaders.add(h);
  }

  const hasIdiom = header.includes("idiom");
  const hasText = header.includes("text");
  if (hasIdiom && hasText) {
    fatalErrors.push({ row: 1, field: "idiom", message: 'header cannot contain both "idiom" and "text"' });
  } else if (!hasIdiom && !hasText) {
    fatalErrors.push({ row: 1, field: "idiom", message: 'missing required column "idiom"' });
  }

  for (const need of ["lang", "meaning_en", "meaning_bn"]) {
    if (!header.includes(need)) {
      fatalErrors.push({ row: 1, field: need, message: `missing required column "${need}"` });
    }
  }

  if (fatalErrors.length > 0) {
    return { header, fatalErrors, rows: [], validRows: [], errors: fatalErrors, totalRows: 0 };
  }

  const idx = new Map<string, number>();
  header.forEach((h, i) => idx.set(h, i));
  const idiomIdx = idx.get("idiom") ?? idx.get("text")!;

  const rows: ParsedIdiomRow[] = [];
  const validRows: ValidIdiomCsvRow[] = [];
  const errors: AdminImportRowError[] = [];
  const seenIdiomKeys = new Set<string>();
  const defaultStatus: ContentStatus = opts?.defaultStatus ?? "DRAFT";

  const dataRecords = parsed.records.slice(1);
  for (let i = 0; i < dataRecords.length; i++) {
    const rec = dataRecords[i];
    const rowNumber = opts?.rowOffset ? opts.rowOffset + i + 2 : rec.rowNumber;
    const cellAt = (name: string) => {
      const col = idx.get(name);
      return col === undefined ? "" : (rec.cells[col] ?? "").trim();
    };

    const idiom = (rec.cells[idiomIdx] ?? "").trim();
    const idiomKey = normalizeIdiomKey(idiom);
    const langRaw = cellAt("lang");
    const lang = langRaw.toUpperCase();
    const typeRaw = cellAt("type");
    const type = (typeRaw || "IDIOM").toUpperCase();
    const meaningEn = cellAt("meaning_en");
    const meaningBn = cellAt("meaning_bn");
    const difficultyRaw = cellAt("difficulty");
    const difficulty = (difficultyRaw || "BEGINNER").toUpperCase();
    const statusRaw = cellAt("status");
    const status = (statusRaw || defaultStatus).toUpperCase();
    const category = cellAt("category");
    const example = cellAt("example");
    const exampleTranslation = cellAt("example_translation");
    const explanation = cellAt("explanation");
    const origin = cellAt("origin");
    const pronunciation = cellAt("pronunciation");

    const rowErrors: AdminImportRowError[] = [];
    const addErr = (field: string, message: string) => {
      rowErrors.push({ row: rowNumber, idiom: idiom || undefined, field, message });
    };

    if (rec.cells.length > header.length) {
      addErr("format", `Row has ${rec.cells.length} columns, expected at most ${header.length} (check for unquoted commas)`);
    }
    if (!idiom) {
      addErr("idiom", "idiom is required");
    } else if (idiom.length > 200) {
      addErr("idiom", "idiom must be at most 200 characters");
    }
    if (!LANG_VALUES.has(lang)) {
      addErr("lang", "lang must be EN or BN");
    }
    if (!TYPE_VALUES.has(type)) {
      addErr("type", "type must be IDIOM, PHRASE or PROVERB");
    }
    if (!meaningEn) {
      addErr("meaning_en", "meaning_en is required");
    } else if (meaningEn.length > 500) {
      addErr("meaning_en", "meaning_en must be at most 500 characters");
    }
    if (!meaningBn) {
      addErr("meaning_bn", "meaning_bn is required");
    } else if (meaningBn.length > 500) {
      addErr("meaning_bn", "meaning_bn must be at most 500 characters");
    }
    if (!DIFFICULTY_VALUES.has(difficulty)) {
      addErr("difficulty", "difficulty must be BEGINNER, INTERMEDIATE or ADVANCED");
    }
    if (!STATUS_VALUES.has(status)) {
      addErr("status", "status must be DRAFT, PUBLISHED or ARCHIVED");
    }
    if (pronunciation.length > 200) {
      addErr("pronunciation", "pronunciation must be at most 200 characters");
    }
    if (explanation.length > 2000) {
      addErr("explanation", "explanation must be at most 2000 characters");
    }
    if (origin.length > 2000) {
      addErr("origin", "origin must be at most 2000 characters");
    }
    if (example.length > 500) {
      addErr("example", "example must be at most 500 characters");
    }
    if (exampleTranslation.length > 500) {
      addErr("example_translation", "example_translation must be at most 500 characters");
    }

    let categoryId: string | null = null;
    if (category && opts?.validCategories) {
      const foundCat = opts.validCategories.get(category.toLowerCase()) ?? null;
      if (!foundCat) {
        addErr("category", `unknown category "${category}"`);
      } else {
        categoryId = foundCat;
      }
    }

    let isDuplicateInFile = false;
    let valid: ValidIdiomCsvRow | undefined;
    if (rowErrors.length === 0) {
      isDuplicateInFile = seenIdiomKeys.has(idiomKey);
      seenIdiomKeys.add(idiomKey);
      valid = {
        rowNumber,
        idiom,
        idiomKey,
        lang: lang as Lang,
        type: type as ItemType,
        meaningEn,
        meaningBn,
        difficulty: difficulty as Difficulty,
        status: status as ContentStatus,
        category,
        categoryId,
        example,
        exampleTranslation: exampleTranslation || null,
        explanation: explanation || null,
        origin: origin || null,
        pronunciation: pronunciation || null,
      };
      validRows.push(valid);
    } else {
      errors.push(...rowErrors);
    }

    rows.push({
      rowNumber,
      idiom,
      idiomKey,
      lang: lang || langRaw,
      type,
      meaningEn,
      meaningBn,
      difficulty,
      category,
      example,
      exampleTranslation,
      explanation,
      origin,
      pronunciation,
      status,
      isDuplicateInFile,
      errors: rowErrors,
      valid,
    });
  }

  return {
    header,
    fatalErrors: [],
    rows,
    validRows,
    errors,
    totalRows: dataRecords.length,
  };
}

export interface CsvChunk {
  csv: string;
  rowNumbers: number[];
  rowMap: Record<number, number>;
  rowCount: number;
  rowOffset: number;
}

/**
 * Splits a CSV into chunks of `chunkSize` data records, preserving the header row,
 * RFC-4180 multiline cells, and both `rowNumbers` (by record index) and `rowMap`
 * (chunk line number -> original CSV line number).
 */
export function chunkCsvRows(csv: string, chunkSize: number): CsvChunk[] {
  const parsed = parseCsvStrict(csv);
  if (parsed.formatError || parsed.records.length < 2) {
    return [{ csv, rowNumbers: [], rowMap: {}, rowCount: 0, rowOffset: 0 }];
  }

  const headerLine = parsed.records[0].cells.map(escapeCsvCell).join(",");
  const dataRecords = parsed.records.slice(1);
  const size = Math.max(1, chunkSize);
  const chunks: CsvChunk[] = [];

  for (let start = 0; start < dataRecords.length; start += size) {
    const slice = dataRecords.slice(start, start + size);
    const lines = [headerLine];
    const rowMap: Record<number, number> = { 1: parsed.records[0].rowNumber };
    let localLine = 1 + headerLine.split("\n").length;

    for (const r of slice) {
      const serialized = r.cells.map(escapeCsvCell).join(",");
      rowMap[localLine] = r.rowNumber;
      lines.push(serialized);
      localLine += serialized.split("\n").length;
    }

    chunks.push({
      csv: lines.join("\n"),
      rowNumbers: slice.map((r) => r.rowNumber),
      rowMap,
      rowCount: slice.length,
      rowOffset: start,
    });
  }

  return chunks;
}
