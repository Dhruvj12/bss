import { useState } from 'react';
import { toast } from 'sonner';
import { Download, Upload, X, Loader2, CheckCircle, AlertTriangle } from 'lucide-react';
import type { ParsedSheet } from '@/services/bulkUpload';

/**
 * The one bulk-upload experience, used wherever records arrive by the
 * sheet-load: Get Sheet → Upload Excel → Preview → Validate → Import.
 *
 * The panel owns none of the rules. It is handed a function that builds the
 * blank sheet, one that reads a filled-in sheet, and one that writes the
 * result — so Leads and Channel Partners look and behave identically without
 * sharing any of their validation.
 */
export function BulkUploadPanel<T>({
  title, whatFor, onGetSheet, onParse, onImport, onClose,
}: {
  title: string;
  /** One line saying what this sheet is for. */
  whatFor: string;
  onGetSheet: () => Promise<void>;
  onParse: (data: ArrayBuffer) => ParsedSheet<T>;
  /** Writes the valid records and returns how many were created. */
  onImport: (records: T[]) => number;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<'sheet' | 'parse' | 'import' | null>(null);
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedSheet<T> | null>(null);
  const [imported, setImported] = useState<number | null>(null);
  const [failure, setFailure] = useState('');

  async function getSheet() {
    setBusy('sheet');
    try {
      await onGetSheet();
      toast.success('Sheet downloaded — fill it in and upload it back');
    } catch {
      toast.error('Could not build the sheet.');
    } finally {
      setBusy(null);
    }
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ''; // so the same file can be chosen twice
    if (!f) return;
    setFileName(f.name);
    setFailure('');
    setImported(null);
    setBusy('parse');

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        setParsed(onParse(ev.target?.result as ArrayBuffer));
      } catch (err) {
        setParsed(null);
        setFailure(err instanceof Error ? err.message : 'Could not read that file. Upload the .xlsx sheet.');
      } finally {
        setBusy(null);
      }
    };
    reader.onerror = () => { setFailure('Could not read that file.'); setBusy(null); };
    reader.readAsArrayBuffer(f);
  }

  function runImport() {
    if (!parsed) return;
    setBusy('import');
    try {
      const count = onImport(parsed.records);
      setImported(count);
      toast.success(`${count} imported`);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'The import did not complete.');
    } finally {
      setBusy(null);
    }
  }

  function again() {
    setParsed(null); setFileName(''); setImported(null); setFailure('');
  }

  const t = parsed?.totals;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-card rounded-xl w-[min(880px,100%)] max-h-[88vh] overflow-auto shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-ink-soft sticky top-0 bg-card rounded-t-xl">
          <div>
            <h3 className="text-[15px] font-bold tracking-tight">{title}</h3>
            <p className="text-[11.5px] text-muted-foreground mt-0.5">{whatFor}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4">
          {/* ── Done ── */}
          {imported !== null ? (
            <div className="text-center py-8">
              <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-3" />
              <p className="text-[14px] font-semibold">{imported} imported</p>
              {t && (t.errors > 0 || t.duplicates > 0) && (
                <p className="text-[11.5px] text-muted-foreground mt-1">
                  {t.errors > 0 && `${t.errors} row${t.errors === 1 ? '' : 's'} had errors`}
                  {t.errors > 0 && t.duplicates > 0 && ' · '}
                  {t.duplicates > 0 && `${t.duplicates} already existed and ${t.duplicates === 1 ? 'was' : 'were'} skipped`}
                </p>
              )}
              <div className="flex justify-center gap-2 mt-5">
                <button onClick={again} className="px-3.5 py-1.5 rounded-md text-[11.5px] font-medium border border-ink-soft hover:bg-muted transition-colors">
                  Import Another Sheet
                </button>
                <button onClick={onClose} className="px-4 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors">
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* ── Step 1 and 2 ── */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={getSheet}
                  disabled={busy === 'sheet'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-medium border border-ink-soft hover:bg-muted disabled:opacity-50 transition-colors"
                >
                  {busy === 'sheet' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Get Sheet
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" /> Upload Excel
                  <input type="file" accept=".xlsx,.xls" onChange={handleFile} className="hidden" />
                </label>
                {fileName && <span className="text-[11.5px] text-muted-foreground">{fileName}</span>}
                {busy === 'parse' && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
              </div>

              {failure && (
                <div className="mt-4 flex items-start gap-2 text-[11.5px] text-bss-red">
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" /> {failure}
                </div>
              )}

              {/* ── Step 3 and 4 — preview and validation together ── */}
              {parsed && t && (
                <div className="mt-5">
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 mb-3">
                    <span className="text-[12.5px] font-medium">{t.total} rows read</span>
                    <span className="text-[11.5px] text-green-600 dark:text-green-400">{t.valid} will import</span>
                    {t.errors > 0 && <span className="text-[11.5px] text-bss-red">{t.errors} with errors</span>}
                    {t.duplicates > 0 && <span className="text-[11.5px] text-amber-600 dark:text-amber-500">{t.duplicates} already exist</span>}
                  </div>

                  {t.total === 0 ? (
                    <p className="text-[12px] text-muted-foreground py-6 text-center">
                      That sheet has no rows in it yet.
                    </p>
                  ) : (
                    <div className="border border-ink-soft rounded-lg overflow-auto max-h-[320px]">
                      <table className="w-full text-[11px]">
                        <thead className="sticky top-0 bg-card">
                          <tr className="text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                            <th className="px-3 py-2 font-medium">#</th>
                            {parsed.columns.map((c) => (
                              <th key={c} className="px-3 py-2 font-medium whitespace-nowrap">{c}</th>
                            ))}
                            <th className="px-3 py-2 font-medium">Result</th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsed.rows.map((row, i) => (
                            <tr key={i} className="border-t border-ink-soft/60">
                              <td className="px-3 py-1.5 text-muted-foreground">{i + 1}</td>
                              {row.cells.map((c, ci) => (
                                <td key={ci} className="px-3 py-1.5 whitespace-nowrap max-w-[180px] truncate" title={c}>{c}</td>
                              ))}
                              <td className="px-3 py-1.5 whitespace-nowrap">
                                {row.error
                                  ? <span className="text-bss-red">{row.error}</span>
                                  : row.duplicate
                                    ? <span className="text-amber-600 dark:text-amber-500">Already Exists — Skipped</span>
                                    : <span className="text-green-600 dark:text-green-400">Will Import</span>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* ── Step 5 ── */}
                  <div className="flex items-center gap-2 mt-4">
                    <button
                      onClick={runImport}
                      disabled={t.valid === 0 || busy === 'import'}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition-colors"
                    >
                      {busy === 'import' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Import {t.valid} row{t.valid === 1 ? '' : 's'}
                    </button>
                    <button onClick={again} className="px-3 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted transition-colors">
                      Choose A Different File
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
