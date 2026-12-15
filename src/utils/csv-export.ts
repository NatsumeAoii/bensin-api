import { downloadBlob } from "./download";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const LINE_BREAK = "\r\n";

function escapeCell(value: string | number): string {
  let str = String(value);
  // Neutralize spreadsheet formula injection before quoting. A leading single
  // quote makes Excel/Sheets treat the cell as text.
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (
    str.includes(",") ||
    str.includes('"') ||
    str.includes("\n") ||
    str.includes("\r")
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Dev-only guard: duplicate headers almost always mean a copy-paste bug in
 * the caller (see the audit's S01). Production exports stay permissive so a
 * bad header can never break a user's download.
 */
function assertUniqueHeaders(headers: string[]): void {
  if (!import.meta.env.DEV) return;
  const seen = new Set<string>();
  for (const header of headers) {
    const normalized = String(header).trim().toLowerCase();
    // Unnamed columns are degenerate but not a copy-paste naming bug.
    if (normalized === "") continue;
    if (seen.has(normalized)) {
      throw new Error(`Duplicate CSV header: "${header}"`);
    }
    seen.add(normalized);
  }
}

/**
 * Builds an RFC 4180 CSV document: UTF-8 BOM (Excel), CRLF line endings,
 * formula-injection-neutralized cells. Short rows are padded to the header
 * width; extra cells are kept. Empty header lists are rejected outright.
 */
export function buildCsv(
  headers: string[],
  rows: (string | number)[][]
): string {
  if (headers.length === 0) {
    throw new Error("CSV export requires at least one header");
  }
  assertUniqueHeaders(headers);

  const width = headers.length;
  const headerLine = headers.map(escapeCell).join(",");
  const bodyLines = rows.map((row) => {
    // Pad short rows; never drop cells from long ones.
    const normalized = [...row];
    while (normalized.length < width) normalized.push("");
    return normalized.map(escapeCell).join(",");
  });
  return "\uFEFF" + [headerLine, ...bodyLines].join(LINE_BREAK);
}

/**
 * Makes a caller-supplied filename safe for the `download` attribute:
 * directory components and OS-forbidden characters are stripped, runs of
 * whitespace collapse to hyphens, and a `.csv` suffix is guaranteed.
 */
export function sanitizeCsvFilename(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    // eslint-disable-next-line no-control-regex -- stripping control chars from filenames is the point
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/\.+$/, "");
  const stem = cleaned.replace(/\.csv$/i, "");
  return stem.length > 0 ? `${stem}.csv` : "download.csv";
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const csv = buildCsv(headers, rows);
  downloadBlob(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
    sanitizeCsvFilename(filename)
  );
}
