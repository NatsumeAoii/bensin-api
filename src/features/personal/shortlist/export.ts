import type { ShortlistEntry } from "@/features/personal/shortlist/shortlist-store";

/**
 * Route-text export (NEW-05): a plain numbered list of saved places using
 * text addresses only. No URLs, no coordinates, no map handoff tokens, so
 * the text can be pasted into any notes app or read aloud.
 */
export function buildRouteText(
  entries: readonly ShortlistEntry[],
  noAddressLabel = "Tanpa alamat"
): string {
  return entries
    .map((entry, index) => {
      const place = [entry.address, entry.city, entry.province]
        .filter((part): part is string => Boolean(part))
        .join(", ");
      const lines = [
        `${index + 1}. ${entry.title} (${entry.kind})`,
        place || noAddressLabel,
      ];
      if (entry.note) lines.push(entry.note);
      return lines.join("\n");
    })
    .join("\n\n");
}

export function downloadRouteText(
  text: string,
  filename = "daftar-stasiun.txt"
): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
