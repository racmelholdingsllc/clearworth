import type { CsvRow } from "@/actions/transactions";

export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if ((c === "," && !inQuotes) || c === "\n") {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += c;
    }
  }
  out.push(cur.trim());
  return out;
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, "_");
}

/** MM/DD/YY, MM/DD/YYYY, or ISO date → YYYY-MM-DD (UTC calendar date). */
function parseBankDate(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
    const [y, m, d] = t.split("-").map(Number);
    const dt = new Date(Date.UTC(y!, m! - 1, d!));
    if (
      dt.getUTCFullYear() !== y ||
      dt.getUTCMonth() !== m! - 1 ||
      dt.getUTCDate() !== d
    ) {
      return null;
    }
    return t;
  }

  const mdy = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (mdy) {
    const month = Number.parseInt(mdy[1]!, 10);
    const day = Number.parseInt(mdy[2]!, 10);
    let year = Number.parseInt(mdy[3]!, 10);
    if (year < 100) year += 2000;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month - 1 ||
      dt.getUTCDate() !== day
    ) {
      return null;
    }
    return dt.toISOString().slice(0, 10);
  }

  const parsed = new Date(t);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

const DATE_HEADERS = new Set([
  "date",
  "posted",
  "transaction_date",
  "posted_on",
  "post_date",
  "trans_date",
]);

const AMOUNT_HEADERS = new Set([
  "amount",
  "debit",
  "credit",
  "transaction_amount",
  "amt",
]);

const DESC_HEADERS = new Set([
  "description",
  "memo",
  "name",
  "payee",
  "merchant",
  "details",
  "transaction_description",
  "narrative",
  "details_of_transaction",
]);

const TYPE_HEADERS = new Set([
  "transaction_type",
  "type",
  "debit_credit",
  "dr_cr",
  "credit_debit",
]);

function findHeaderIndex(headers: string[], candidates: Set<string>): number {
  return headers.findIndex((h) => candidates.has(h));
}

export type CsvImportMapping = {
  dateIdx: number;
  amountIdx: number;
  descriptionIdx: number;
  /** When set, amount column is treated as magnitude; Debit/negative types vs Credit/positive. */
  typeIdx: number | null;
};

export function splitCsvLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export type ParsedCsvTable = {
  headers: string[];
  headersNormalized: string[];
  rows: string[][];
};

export function parseCsvTable(text: string): { ok: true; table: ParsedCsvTable } | { ok: false; error: string } {
  const lines = splitCsvLines(text);
  if (lines.length < 2) {
    return { ok: false, error: "CSV needs a header row and at least one data row." };
  }
  const headers = parseCsvLine(lines[0]!);
  const headersNormalized = headers.map((h) => normalizeHeader(h));
  const rows = lines.slice(1).map((line) => parseCsvLine(line));
  return { ok: true, table: { headers, headersNormalized, rows } };
}

function defaultDescriptionIdx(
  columnCount: number,
  dateIdx: number,
  amountIdx: number,
  typeIdx: number | null
): number {
  const used = new Set<number>([dateIdx, amountIdx]);
  if (typeIdx != null) used.add(typeIdx);
  for (let i = 0; i < columnCount; i++) {
    if (!used.has(i)) return i;
  }
  return 0;
}

/** Suggested column indices from header names (-1 if unknown). */
export function suggestCsvImportMapping(normalizedHeaders: string[]): CsvImportMapping {
  const dateIdx = findHeaderIndex(normalizedHeaders, DATE_HEADERS);
  const amountIdx = findHeaderIndex(normalizedHeaders, AMOUNT_HEADERS);
  const typeIdxFound = findHeaderIndex(normalizedHeaders, TYPE_HEADERS);
  const typeIdx: number | null = typeIdxFound >= 0 ? typeIdxFound : null;

  let descIdx = findHeaderIndex(normalizedHeaders, DESC_HEADERS);
  if (descIdx < 0 && dateIdx >= 0 && amountIdx >= 0) {
    descIdx = defaultDescriptionIdx(
      normalizedHeaders.length,
      dateIdx,
      amountIdx,
      typeIdx
    );
  }
  if (descIdx < 0) descIdx = 0;

  return {
    dateIdx,
    amountIdx,
    descriptionIdx: descIdx,
    typeIdx,
  };
}

export function parseTransactionsCsvWithMapping(
  table: ParsedCsvTable,
  mapping: CsvImportMapping
): { rows: CsvRow[]; errors: string[] } {
  const { rows: dataRows } = table;
  const { dateIdx, amountIdx, descriptionIdx, typeIdx } = mapping;
  const colCount = table.headers.length;

  if (dateIdx < 0 || amountIdx < 0 || descriptionIdx < 0) {
    return {
      rows: [],
      errors: ["Choose Date, Amount, and Description columns."],
    };
  }
  if (dateIdx >= colCount || amountIdx >= colCount || descriptionIdx >= colCount) {
    return { rows: [], errors: ["Column mapping is out of range for this file."] };
  }
  if (typeIdx != null && (typeIdx < 0 || typeIdx >= colCount)) {
    return { rows: [], errors: ["Transaction type column is out of range."] };
  }

  const rows: CsvRow[] = [];
  const errors: string[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const cells = dataRows[i]!;
    const lineNum = i + 2;
    const rawDate = cells[dateIdx]?.trim() ?? "";
    const rawAmt = cells[amountIdx]?.replace(/[$,]/g, "").trim() ?? "";
    const rawType =
      typeIdx != null ? (cells[typeIdx]?.trim().toLowerCase() ?? "") : "";
    const desc = cells[descriptionIdx]?.trim() ?? "";

    const iso = parseBankDate(rawDate);
    const absAmount = Number.parseFloat(rawAmt);
    if (!iso) {
      errors.push(`Line ${lineNum}: bad date "${rawDate}"`);
      continue;
    }
    if (Number.isNaN(absAmount)) {
      errors.push(`Line ${lineNum}: bad amount "${rawAmt}"`);
      continue;
    }

    const absCents = Math.round(Math.abs(absAmount) * 100);

    let signedCents: number;
    if (typeIdx != null && rawType) {
      if (
        rawType === "debit" ||
        rawType === "dr" ||
        rawType === "withdrawal" ||
        rawType === "purchase"
      ) {
        signedCents = -absCents;
      } else if (
        rawType === "credit" ||
        rawType === "cr" ||
        rawType === "deposit" ||
        rawType === "income"
      ) {
        signedCents = absCents;
      } else {
        errors.push(`Line ${lineNum}: unknown transaction type "${cells[typeIdx!]?.trim() ?? ""}"`);
        continue;
      }
    } else {
      signedCents = Math.round(absAmount * 100);
    }

    rows.push({
      occurred_on: iso,
      amount_cents: signedCents,
      description: desc || `Import line ${lineNum}`,
      merchant: null,
    });
  }

  return { rows, errors };
}

/**
 * Auto-detect columns from header names (legacy one-step import).
 */
export function parseTransactionsCsv(text: string): {
  rows: CsvRow[];
  errors: string[];
} {
  const parsed = parseCsvTable(text);
  if (!parsed.ok) {
    return { rows: [], errors: [parsed.error] };
  }

  const mapping = suggestCsvImportMapping(parsed.table.headersNormalized);
  if (mapping.dateIdx < 0 || mapping.amountIdx < 0) {
    return {
      rows: [],
      errors: [
        "Could not guess date and amount columns. Paste the file and map columns manually.",
      ],
    };
  }

  return parseTransactionsCsvWithMapping(parsed.table, mapping);
}
