const FORMULA_PREFIX = /^[=+\-@\t\r]/;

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

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const BOM = "\uFEFF";
  const headerLine = headers.map(escapeCell).join(",");
  const bodyLines = rows.map((row) => row.map(escapeCell).join(","));
  const csv = BOM + [headerLine, ...bodyLines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  try {
    a.click();
  } finally {
    a.remove();
    // Some browsers cancel a download if the object URL is revoked in the same
    // task as the click. Revoke on the next task instead.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
