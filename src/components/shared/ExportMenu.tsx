import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { Download, FileSpreadsheet, FileText, Printer, ChevronDown, Loader2 } from 'lucide-react';
import {
  exportToCSV, exportToExcel, exportSheetsToCSV, exportSheetsToExcel,
  exportPageToCSV, exportPageToExcel, sheetHasContent, countRows, printAsPdf,
  type ExportColumn, type ExportSheet, type ExportPageSheet,
} from '@/utils/export';
import { todayISO } from '@/utils';

/**
 * THE EXPORT BUTTON
 *
 * One control, on every page, offering the same three things in the same
 * order — so nobody has to learn where a particular screen hides its export.
 *
 *   CSV        for a spreadsheet, or anything that reads one
 *   Excel      a real .xlsx, styled, filtered and frozen
 *   PDF Print  the page itself, printed as it looks
 *
 * The PDF route is the browser's own print dialogue rather than a drawn or
 * screenshotted document: it keeps the real layout and leaves the text
 * selectable and searchable. The print stylesheet does the rest.
 */
export function ExportMenu({
  title, columns, rows, sheets, pages, disabled, className = '',
}: {
  /** Names the file and heads the printed page. */
  title: string;
  /** Omit columns, rows and sheets on a page that has no table to export —
   *  the menu then offers PDF Print alone, which is honest. */
  columns?: ExportColumn[];
  rows?: Record<string, unknown>[];
  /**
   * For a screen built of tabs. Every tab travels: one worksheet each in
   * Excel, one headed block each in CSV — so exporting never silently
   * loses the tabs that were not open at the time.
   */
  sheets?: ExportSheet[];
  /**
   * The richest form: a page laid out on a sheet the way it reads on
   * screen — the scope in force, then the scorecards, then the tables.
   */
  pages?: ExportPageSheet[];
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'excel' | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // Close on a click anywhere else, and on Escape.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const file = `${title.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-')}-${todayISO()}`;
  const data = rows || [];
  const laidOut = (pages || []).filter(sheetHasContent);
  const hasPages = laidOut.length > 0;
  const tabbed = (sheets || []).filter((s) => s.rows.length && s.columns.length);
  const hasTabs = tabbed.length > 0;
  const hasData = hasPages || hasTabs || (data.length > 0 && !!columns?.length);
  const rowCount = hasPages
    ? countRows(laidOut)
    : hasTabs ? tabbed.reduce((t, s) => t + s.rows.length, 0) : data.length;
  const sheetCount = hasPages ? laidOut.length : tabbed.length;

  function csv() {
    if (!hasData) return;
    if (hasPages) exportPageToCSV(laidOut, file);
    else if (hasTabs) exportSheetsToCSV(tabbed, file);
    else exportToCSV(data, file, columns);
    toast.success('Exported to CSV', {
      description: sheetCount > 1 ? `${sheetCount} sections · ${rowCount} rows` : `${rowCount} rows`,
    });
    setOpen(false);
  }

  async function excel() {
    if (!hasData) return;
    setBusy('excel');
    try {
      if (hasPages) await exportPageToExcel(laidOut, file);
      else if (hasTabs) await exportSheetsToExcel(tabbed, file);
      else await exportToExcel(data, file, columns, title);
      toast.success('Exported to Excel', {
        description: sheetCount > 1
          ? `${sheetCount} worksheets · ${rowCount} rows`
          : `${rowCount} rows`,
      });
    } catch {
      toast.error('Could not build the Excel file.');
    } finally {
      setBusy(null);
      setOpen(false);
    }
  }

  function pdf() {
    setOpen(false);
    // Let the menu close before the print dialogue captures the page.
    setTimeout(() => printAsPdf(file), 120);
  }

  return (
    <div ref={box} className={`relative print:hidden ${className}`}>
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        className="btn-outline py-1.5 px-3.5 text-[12.5px]"
        title="Export This Page"
      >
        <Download className="w-3.5 h-3.5" />
        Export
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[248px] card-bold p-2 z-50">
          <Option
            icon={<FileText className="w-4 h-4 text-bss-red" />}
            label="CSV"
            hint={hasData ? (sheetCount > 1 ? `${rowCount} rows across ${sheetCount} sections` : `${rowCount} rows`) : 'Nothing on this page to export'}
            onClick={csv}
            disabled={!hasData}
          />
          <Option
            icon={busy === 'excel'
              ? <Loader2 className="w-4 h-4 text-bss-red animate-spin" />
              : <FileSpreadsheet className="w-4 h-4 text-bss-red" />}
            label="Excel"
            hint={hasData ? (sheetCount > 1 ? 'One worksheet per section' : 'Styled .xlsx with filters') : 'Nothing on this page to export'}
            onClick={excel}
            disabled={!hasData || busy === 'excel'}
          />
          <Option
            icon={<Printer className="w-4 h-4 text-bss-red" />}
            label="PDF Print"
            hint="The page as it looks, folded sections and all"
            onClick={pdf}
          />
        </div>
      )}
    </div>
  );
}

function Option({
  icon, label, hint, onClick, disabled,
}: {
  icon: React.ReactNode; label: string; hint: string;
  onClick: () => void; disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-start gap-3 w-full text-left px-3 py-2.5 rounded-xl hover:bg-muted
                 transition-colors disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <span className="mt-0.5 flex-shrink-0">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[13px] font-bold">{label}</span>
        <span className="block text-[11.5px] text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}
