const FORMULA_PREFIX_RE = /^[\s]*[=+\-@\t\r]/;

/**
 * Neutralizes CSV formula injection (Excel / Google Sheets) and applies RFC-4180 quoting.
 */
export function sanitizeCsvCell(value: string | null | undefined): string {
  let text = String(value ?? "").replace(/\0/g, "");
  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export interface CsvLeadRow {
  ig_handle: string;
  full_name?: string | null;
  email?: string | null;
  intent: string;
  notes?: string | null;
  source_post_id?: string | null;
  created_at?: string | null;
}

export function leadsToCsv(leads: ReadonlyArray<CsvLeadRow>): string {
  const header = [
    "ig_handle",
    "full_name",
    "email",
    "intent",
    "notes",
    "source_post_id",
    "created_at",
  ].join(",");

  const rows = leads.map((lead) =>
    [
      sanitizeCsvCell(lead.ig_handle),
      sanitizeCsvCell(lead.full_name),
      sanitizeCsvCell(lead.email),
      sanitizeCsvCell(lead.intent),
      sanitizeCsvCell(lead.notes),
      sanitizeCsvCell(lead.source_post_id),
      sanitizeCsvCell(lead.created_at),
    ].join(",")
  );

  return [header, ...rows].join("\r\n");
}
