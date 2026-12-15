/**
 * Single download implementation (UT-25): materialize a Blob behind a
 * temporary anchor click, then revoke the object URL on the next task so
 * browsers that cancel downloads on same-task revocation still save the
 * file. Used by the CSV exporter and the weekly-digest export.
 */
export function downloadBlob(blob: Blob, filename: string): void {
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
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export function downloadText(
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  downloadBlob(new Blob([content], { type: mimeType }), filename);
}
