import type { PriceChangeEvent } from "@/types/fuels/api";
import { formatDeltaRupiah, formatRupiah } from "@/utils/format";

/**
 * Weekly-digest exports for the change feed (PG-06): pure builders so the
 * CSV/Markdown output is testable without touching the DOM download path
 * (which stays in the page, via `csv-export` and a Blob download).
 */

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
}

/**
 * CSV rows for a digest: date, province, product, old price (raw IDR),
 * new price (raw IDR), signed delta with percent. Headers are localized
 * by the caller.
 */
export function changeEventCsvRows(
  events: PriceChangeEvent[],
  locale?: string
): Array<[string, string, string, number, number, string]> {
  return events.map((event) => [
    event.date,
    event.province,
    event.product,
    event.old_price,
    event.new_price,
    formatDeltaRupiah(event.change_absolute, event.change_percent, locale),
  ]);
}

export interface ChangeDigestMarkdownOptions {
  title: string;
  generatedLabel: string;
  locale?: string;
  headings: {
    date: string;
    province: string;
    product: string;
    oldPrice: string;
    newPrice: string;
    change: string;
  };
}

/** Markdown digest: events grouped by date heading, newest first. */
export function buildChangeDigestMarkdown(
  events: PriceChangeEvent[],
  options: ChangeDigestMarkdownOptions
): string {
  const byDate = new Map<string, PriceChangeEvent[]>();
  for (const event of events) {
    const group = byDate.get(event.date);
    if (group) group.push(event);
    else byDate.set(event.date, [event]);
  }

  const lines: string[] = [
    `# ${options.title}`,
    "",
    options.generatedLabel,
    "",
  ];

  for (const date of [...byDate.keys()].sort((a, b) => b.localeCompare(a))) {
    lines.push(`## ${date}`, "");
    lines.push(
      `| ${options.headings.province} | ${options.headings.product} | ${options.headings.oldPrice} | ${options.headings.newPrice} | ${options.headings.change} |`,
      "| --- | --- | --- | --- | --- |"
    );
    for (const event of byDate.get(date) ?? []) {
      lines.push(
        `| ${escapeMarkdownCell(event.province)} | ${escapeMarkdownCell(event.product)} | ${formatRupiah(event.old_price, options.locale)} | ${formatRupiah(event.new_price, options.locale)} | ${formatDeltaRupiah(event.change_absolute, event.change_percent, options.locale)} |`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}
