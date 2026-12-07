import { describe, expect, it } from "vitest";
import {
  SAMPLE_IDIOMS_CSV,
  chunkCsvRows,
  escapeCsvCell,
  normalizeIdiomKey,
  parseAndValidateIdiomsCsv,
  parseCsvStrict,
} from "./csv";

const CATS = new Map<string, string>([
  ["easy", "cat-easy"],
  ["medium", "cat-medium"],
  ["hard", "cat-hard"],
]);

describe("parseCsvStrict", () => {
  it("strips UTF-8 BOM, handles CRLF/LF, escaped quotes, multiline quoted cells, and blank lines with exact row numbers", () => {
    const raw =
      "\uFEFFidiom,lang,meaning_en,meaning_bn\r\n" +
      "\r\n" +
      'Break the ice,EN,"Line 1\nLine ""2""",অর্থ ১\r\n' +
      "\n" +
      "A piece of cake,EN,Very easy,খুব সহজ\n";

    const res = parseCsvStrict(raw);
    expect(res.formatError).toBeUndefined();
    expect(res.records).toEqual([
      { rowNumber: 1, cells: ["idiom", "lang", "meaning_en", "meaning_bn"] },
      { rowNumber: 3, cells: ["Break the ice", "EN", 'Line 1\nLine "2"', "অর্থ ১"] },
      { rowNumber: 6, cells: ["A piece of cake", "EN", "Very easy", "খুব সহজ"] },
    ]);
  });

  it("reports unclosed quotes with exact starting row number", () => {
    const raw = 'idiom,lang,meaning_en,meaning_bn\nBreak the ice,EN,"unclosed,অর্থ\n';
    const res = parseCsvStrict(raw);
    expect(res.formatError).toEqual({ row: 2, message: "Malformed CSV: unclosed quoted field" });
    expect(res.records).toEqual([]);
  });
});

describe("parseAndValidateIdiomsCsv", () => {
  it("validates SAMPLE_IDIOMS_CSV with 3 valid rows and 0 errors", () => {
    const res = parseAndValidateIdiomsCsv(SAMPLE_IDIOMS_CSV, { validCategories: CATS });
    expect(res.fatalErrors).toEqual([]);
    expect(res.errors).toEqual([]);
    expect(res.totalRows).toBe(3);
    expect(res.validRows).toHaveLength(3);
    expect(res.validRows[0]).toMatchObject({ idiom: "Break the ice", lang: "EN", categoryId: "cat-easy" });
    expect(res.validRows[1]).toMatchObject({ idiom: "Once in a blue moon", lang: "EN", categoryId: "cat-medium" });
    expect(res.validRows[2]).toMatchObject({ idiom: "অকালকুষ্মাণ্ড", lang: "BN", categoryId: "cat-hard" });
  });

  it("accepts legacy text header and rejects duplicate or conflicting headers", () => {
    const legacy = parseAndValidateIdiomsCsv("lang,text,meaning_en,meaning_bn\nEN,Cold feet,Nervous,ভয়\n");
    expect(legacy.fatalErrors).toEqual([]);
    expect(legacy.validRows[0].idiom).toBe("Cold feet");

    const both = parseAndValidateIdiomsCsv("idiom,text,lang,meaning_en,meaning_bn\nx,y,EN,a,b\n");
    expect(both.fatalErrors.some((e) => /both "idiom" and "text"/.test(e.message))).toBe(true);

    const dup = parseAndValidateIdiomsCsv("idiom,lang,lang,meaning_en,meaning_bn\nx,EN,EN,a,b\n");
    expect(dup.fatalErrors.some((e) => /duplicate column "lang"/.test(e.message))).toBe(true);

    const missing = parseAndValidateIdiomsCsv("idiom,lang\nx,EN\n");
    expect(missing.fatalErrors.map((e) => e.field)).toEqual(["meaning_en", "meaning_bn"]);
  });

  it("detects extra columns, enum/length violations, unknown categories, within-file duplicates, and rowOffset", () => {
    const csv = [
      "idiom,lang,meaning_en,meaning_bn,type,difficulty,category,status",
      "Valid one,EN,m1,ম1,IDIOM,BEGINNER,easy,DRAFT",
      "Bad lang,XX,m2,ম2,WRONG,HARDEST,unknown-cat,BOGUS",
      "Extra col,EN,unquoted, comma,ম3,IDIOM,BEGINNER,easy,DRAFT",
      "  valid   one ,EN,m4,ম4,IDIOM,BEGINNER,easy,DRAFT",
    ].join("\n");

    const res = parseAndValidateIdiomsCsv(csv, { validCategories: CATS, rowOffset: 100 });
    expect(res.totalRows).toBe(4);
    expect(res.validRows).toHaveLength(2);
    expect(res.rows[3].isDuplicateInFile).toBe(true);
    expect(res.rows[3].rowNumber).toBe(105);
    expect(res.rows[1].errors.map((e) => [e.row, e.field])).toEqual([
      [103, "lang"],
      [103, "type"],
      [103, "difficulty"],
      [103, "status"],
      [103, "category"],
    ]);
    expect(res.rows[2].errors.some((e) => e.field === "format" && e.row === 104)).toBe(true);
  });

  it("normalizes idiom keys consistently and escapes CSV cells", () => {
    expect(normalizeIdiomKey("  Break   the   ICE ")).toBe("break the ice");
    expect(escapeCsvCell('a, "b"\nc')).toBe('"a, ""b""\nc"');
    expect(escapeCsvCell("plain")).toBe("plain");
  });
});

describe("chunkCsvRows", () => {
  it("splits a 250-row CSV with blank lines and multiline quoted fields into exact chunks preserving original line numbers", () => {
    const lines: string[] = ["idiom,lang,meaning_en,meaning_bn"];
    const expectedLineNumbers: number[] = [];
    let physicalLine = 2;

    for (let i = 1; i <= 250; i++) {
      if (i % 50 === 0) {
        lines.push("");
        physicalLine++;
      }
      expectedLineNumbers.push(physicalLine);
      if (i % 25 === 0) {
        lines.push(`"Idiom ${i}",EN,"Meaning ${i}\nline two",অর্থ ${i}`);
        physicalLine += 2;
      } else {
        lines.push(`Idiom ${i},EN,Meaning ${i},অর্থ ${i}`);
        physicalLine += 1;
      }
    }

    const chunks = chunkCsvRows(lines.join("\n"), 100);
    expect(chunks).toHaveLength(3);
    expect(chunks.map((c) => c.rowCount)).toEqual([100, 100, 50]);
    expect(chunks.map((c) => c.rowOffset)).toEqual([0, 100, 200]);

    const reassembledLineNumbers: number[] = [];
    for (const chunk of chunks) {
      const parsed = parseAndValidateIdiomsCsv(chunk.csv);
      expect(parsed.fatalErrors).toEqual([]);
      expect(parsed.validRows).toHaveLength(chunk.rowCount);
      for (const r of parsed.validRows) {
        reassembledLineNumbers.push(chunk.rowMap[r.rowNumber]);
      }
    }
    expect(reassembledLineNumbers).toEqual(expectedLineNumbers);
  });
});
