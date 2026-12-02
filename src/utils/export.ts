import { downloadBlob } from '@/utils';

/**
 * Export data as CSV file
 */
export function exportToCSV(data: Record<string, unknown>[], filename: string, columns?: { key: string; label: string }[]) {
  if (data.length === 0) return;

  const cols = columns || Object.keys(data[0]).map((k) => ({ key: k, label: k }));
  const header = cols.map((c) => `"${c.label}"`).join(',');
  const rows = data.map((row) =>
    cols.map((c) => {
      const val = row[c.key];
      if (val == null) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    }).join(',')
  );
  const csv = [header, ...rows].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${filename}.csv`);
}

/**
 * Export data as JSON file
 */
export function exportToJSON(data: unknown, filename: string) {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  downloadBlob(blob, `${filename}.json`);
}

/**
 * Get column definitions for standard export formats
 */
export const EXPORT_COLUMNS = {
  leads: [
    { key: 'organization', label: 'Organization' },
    { key: 'contact_name', label: 'Contact Name' },
    { key: 'contact_phone', label: 'Phone' },
    { key: 'contact_email', label: 'Email' },
    { key: 'department', label: 'Department' },
    { key: 'stage', label: 'Stage' },
    { key: 'resolution_code', label: 'Resolution' },
    { key: 'follow_up_date', label: 'Follow-up' },
    { key: 'created_at', label: 'Created' },
  ],
  meetings: [
    { key: 'date', label: 'Date' },
    { key: 'time', label: 'Time' },
    { key: 'customer_name', label: 'Customer' },
    { key: 'contact_person', label: 'Contact' },
    { key: 'meeting_type', label: 'Type' },
    { key: 'status', label: 'Status' },
    { key: 'purpose', label: 'Purpose' },
    { key: 'outcome', label: 'Outcome' },
  ],
  payments: [
    { key: 'date', label: 'Date' },
    { key: 'cust', label: 'Customer' },
    { key: 'amount', label: 'Amount' },
    { key: 'payment_type', label: 'Type' },
    { key: 'payment_mode', label: 'Mode' },
    { key: 'reference_number', label: 'Reference' },
    { key: 'invoice_number', label: 'Invoice' },
  ],
};

// ═══════════════════════════════════════════════════════════════
// EXCEL
// ───────────────────────────────────────────────────────────────
// A real .xlsx, not a CSV with the wrong extension: a styled header row,
// frozen so it stays visible while scrolling, columns sized to their
// contents, and an auto-filter so the recipient can sort and slice it
// without doing anything first.
// ═══════════════════════════════════════════════════════════════

export interface ExportColumn { key: string; label: string }

export async function exportToExcel(
  rows: Record<string, unknown>[],
  filename: string,
  columns?: ExportColumn[],
  sheetName = 'Export',
): Promise<void> {
  const cols = columns || Object.keys(rows[0] || {}).map((k) => ({ key: k, label: k }));
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();
  const ws = wb.addWorksheet(sheetName.slice(0, 31));

  ws.columns = cols.map((c) => ({
    header: c.label,
    key: c.key,
    // Wide enough for the heading, and for the longest value under it.
    width: Math.min(46, Math.max(
      c.label.length + 4,
      ...rows.slice(0, 200).map((r) => String(r[c.key] ?? '').length + 2),
    )),
  }));

  rows.forEach((r) => {
    const line: Record<string, unknown> = {};
    cols.forEach((c) => { line[c.key] = r[c.key] ?? ''; });
    ws.addRow(line);
  });

  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111111' } };
  head.alignment = { vertical: 'middle' };
  head.height = 20;

  ws.views = [{ state: 'frozen', ySplit: 1 }];
  if (rows.length) {
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  }

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${filename}.xlsx`,
  );
}

/**
 * PDF, by way of the browser's own print dialogue.
 *
 * Deliberately not a canvas snapshot or a hand-drawn PDF. Printing the real
 * page keeps the real layout, real fonts and selectable, searchable text —
 * and the print stylesheet in globals.css strips the sidebar, topbar and
 * controls so what lands on the page is the content, styled as it is on
 * screen. The reader chooses "Save as PDF" in the dialogue.
 */
export function printAsPdf(title?: string): void {
  const html = document.documentElement;
  const previousTitle = document.title;

  // Dark mode belongs on a screen, not on paper. Removing the class is far
  // more reliable than trying to override every `dark:` utility in print CSS
  // — that is what left the Promised vs Actual table black on a white sheet.
  const wasDark = html.classList.contains('dark');
  if (wasDark) html.classList.remove('dark');

  // Everything folded away is still data, and the reason the page is being
  // printed. Open every disclosure, then put them back exactly as they were.
  const closed = Array.from(document.querySelectorAll('details:not([open])')) as HTMLDetailsElement[];
  closed.forEach((d) => { d.open = true; });

  if (title) {
    // The browser offers the document title as the PDF's filename.
    document.title = title;
  }

  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    document.title = previousTitle;
    if (wasDark) html.classList.add('dark');
    closed.forEach((d) => { d.open = false; });
    window.removeEventListener('afterprint', restore);
  };
  window.addEventListener('afterprint', restore);

  // The layout must settle with everything open before the dialogue opens.
  requestAnimationFrame(() => {
    window.print();
    // Some browsers never fire afterprint; restore regardless.
    setTimeout(restore, 4000);
  });
}

// ═══════════════════════════════════════════════════════════════
// MANY TABS, ONE FILE
// ───────────────────────────────────────────────────────────────
// A screen built of tabs — Reports, Set Targets — holds several tables at
// once. Exporting only the tab that happens to be open would quietly lose
// the rest, so every tab travels: one worksheet each in Excel, and one
// clearly headed block each in CSV.
// ═══════════════════════════════════════════════════════════════

export interface ExportSheet {
  /** Becomes the worksheet name, and the CSV block heading. */
  name: string;
  columns: ExportColumn[];
  rows: Record<string, unknown>[];
}

/** Excel keeps worksheet names to 31 characters and forbids : \ / ? * [ ]. */
const safeSheetName = (name: string, index: number) => {
  const clean = name.replace(/[:\/?*[\]]/g, ' ').trim().slice(0, 31);
  return clean || `Sheet ${index + 1}`;
};

export async function exportSheetsToExcel(sheets: ExportSheet[], filename: string): Promise<void> {
  const withRows = sheets.filter((s) => s.rows.length && s.columns.length);
  if (!withRows.length) return;

  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();

  withRows.forEach((sheet, i) => {
    const ws = wb.addWorksheet(safeSheetName(sheet.name, i));
    ws.columns = sheet.columns.map((c) => ({
      header: c.label,
      key: c.key,
      width: Math.min(46, Math.max(
        c.label.length + 4,
        ...sheet.rows.slice(0, 200).map((r) => String(r[c.key] ?? '').length + 2),
      )),
    }));
    sheet.rows.forEach((r) => {
      const line: Record<string, unknown> = {};
      sheet.columns.forEach((c) => { line[c.key] = r[c.key] ?? ''; });
      ws.addRow(line);
    });

    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111111' } };
    head.height = 20;
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columns.length } };
  });

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${filename}.xlsx`,
  );
}

/** CSV has no sheets, so each tab becomes a headed block with a blank line
 *  between — the convention spreadsheets and humans both cope with. */
export function exportSheetsToCSV(sheets: ExportSheet[], filename: string): void {
  const quote = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const blocks = sheets
    .filter((s) => s.rows.length && s.columns.length)
    .map((s) => [
      quote(s.name.toUpperCase()),
      s.columns.map((c) => quote(c.label)).join(','),
      ...s.rows.map((r) => s.columns.map((c) => quote(r[c.key])).join(',')),
    ].join('\n'));

  if (!blocks.length) return;
  const blob = new Blob(['\ufeff' + blocks.join('\n\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${filename}.csv`);
}

// ═══════════════════════════════════════════════════════════════
// SECTIONS — a page, laid out on a sheet the way it reads on screen
// ───────────────────────────────────────────────────────────────
// A page is rarely one flat table. Promised vs Actual is a scope, then a
// table. The Dashboard is a row of scorecards, then a funnel, then money.
// Exporting only the biggest table would throw the rest away, so a sheet is
// built from sections instead: a heading, an optional key/value block, and
// an optional table — stacked down the sheet in the order they appear on
// the page.
// ═══════════════════════════════════════════════════════════════

export interface ExportSection {
  /** A heading above this block. */
  title?: string;
  /** Key/value pairs — the filters in force, a set of totals, a scorecard. */
  meta?: Array<[string, string | number]>;
  columns?: ExportColumn[];
  rows?: Record<string, unknown>[];
  /** Number the rows. On by default for any table with rows. */
  serial?: boolean;
}

export interface ExportPageSheet {
  name: string;
  sections: ExportSection[];
}

const SR = 'Sr No';

/** Sections carrying nothing at all are dropped rather than exported blank. */
const liveSections = (sections: ExportSection[]) =>
  sections.filter((s) => (s.rows && s.rows.length) || (s.meta && s.meta.length));

export const sheetHasContent = (sheet: ExportPageSheet) => liveSections(sheet.sections).length > 0;

export const countRows = (sheets: ExportPageSheet[]) =>
  sheets.reduce((t, s) => t + s.sections.reduce((n, x) => n + (x.rows?.length || 0), 0), 0);

// ─── Excel ───────────────────────────────────────────────────

export async function exportPageToExcel(
  sheets: ExportPageSheet[],
  filename: string,
): Promise<void> {
  const live = sheets.filter(sheetHasContent);
  if (!live.length) return;

  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();

  const INK = 'FF111111';
  const RED = 'FFDC2626';
  const SOFT = 'FFF3F4F6';

  live.forEach((sheet, si) => {
    const clean = sheet.name.replace(/[:\/?*[\]]/g, ' ').trim().slice(0, 31);
    const ws = wb.addWorksheet(clean || `Sheet ${si + 1}`);
    let width: number[] = [];
    let row = 1;

    liveSections(sheet.sections).forEach((section, idx) => {
      if (idx > 0) row += 1; // a blank line between blocks

      if (section.title) {
        const cell = ws.getCell(row, 1);
        cell.value = section.title;
        cell.font = { bold: true, size: 12, color: { argb: RED } };
        row += 1;
      }

      // Key/value block — filters, scorecards, totals.
      (section.meta || []).forEach(([label, value]) => {
        const k = ws.getCell(row, 1);
        k.value = label;
        k.font = { bold: true };
        k.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SOFT } };
        ws.getCell(row, 2).value = value as any;
        width[0] = Math.max(width[0] || 0, String(label).length + 4);
        width[1] = Math.max(width[1] || 0, String(value).length + 4);
        row += 1;
      });

      const cols = section.columns || [];
      const rows = section.rows || [];
      if (!cols.length || !rows.length) return;

      const numbered = section.serial !== false;
      const headings = numbered ? [SR, ...cols.map((c) => c.label)] : cols.map((c) => c.label);

      const head = ws.getRow(row);
      headings.forEach((h, i) => {
        const cell = head.getCell(i + 1);
        cell.value = h;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INK } };
        cell.alignment = { vertical: 'middle' };
        width[i] = Math.max(width[i] || 0, h.length + 4);
      });
      head.height = 20;
      const headRow = row;
      row += 1;

      rows.forEach((r, n) => {
        const values = numbered ? [n + 1, ...cols.map((c) => r[c.key] ?? '')]
          : cols.map((c) => r[c.key] ?? '');
        values.forEach((v, i) => {
          ws.getCell(row, i + 1).value = v as any;
          width[i] = Math.max(width[i] || 0, String(v ?? '').length + 3);
        });
        row += 1;
      });

      // Filtering only makes sense when the sheet holds a single table.
      if (liveSections(sheet.sections).length === 1) {
        ws.views = [{ state: 'frozen', ySplit: headRow }];
        ws.autoFilter = {
          from: { row: headRow, column: 1 },
          to: { row: headRow, column: headings.length },
        };
      }
    });

    width.forEach((w, i) => { ws.getColumn(i + 1).width = Math.min(48, Math.max(10, w)); });
  });

  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${filename}.xlsx`,
  );
}

// ─── CSV ─────────────────────────────────────────────────────

/** CSV has no sheets or styling, so structure is carried by headed blocks
 *  separated by blank lines — which spreadsheets and people both read. */
export function exportPageToCSV(sheets: ExportPageSheet[], filename: string): void {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const out: string[] = [];

  sheets.filter(sheetHasContent).forEach((sheet, si) => {
    if (si > 0) out.push('');
    out.push(q(sheet.name.toUpperCase()));

    liveSections(sheet.sections).forEach((section, idx) => {
      if (idx > 0 || section.title) out.push('');
      if (section.title) out.push(q(section.title));

      (section.meta || []).forEach(([label, value]) => {
        out.push(`${q(label)},${q(value)}`);
      });

      const cols = section.columns || [];
      const rows = section.rows || [];
      if (!cols.length || !rows.length) return;

      const numbered = section.serial !== false;
      if (section.meta?.length) out.push('');
      out.push((numbered ? [q(SR)] : []).concat(cols.map((c) => q(c.label))).join(','));
      rows.forEach((r, n) => {
        out.push((numbered ? [q(n + 1)] : []).concat(cols.map((c) => q(r[c.key]))).join(','));
      });
    });
  });

  if (!out.length) return;
  downloadBlob(
    new Blob(['\ufeff' + out.join('\n')], { type: 'text/csv;charset=utf-8;' }),
    `${filename}.csv`,
  );
}
