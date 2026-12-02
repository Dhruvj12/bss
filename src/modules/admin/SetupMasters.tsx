import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { downloadSetupWorkbook, parseSetupWorkbook, SETUP_SHEETS, type ParsedWorkbook } from '@/services/setupWorkbook';
import { uid } from '@/utils';
import { toast } from 'sonner';
import {
  Download, Upload, FileSpreadsheet, CheckCircle, AlertTriangle,
  ArrowRight, Settings2, Layers, Building2, Package,
} from 'lucide-react';

/**
 * "Setup Your Masters" — the guided setup experience.
 *
 * One workbook, every master, populated in one step. Manual
 * configuration of each master remains available in the other
 * Admin tabs; this is the fast path, not the only path.
 */
export function SetupMasters() {
  const store = useDataStore();
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedWorkbook | null>(null);
  const [status, setStatus] = useState<'idle' | 'parsing' | 'preview' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!f) return;
    setFile(f);
    setStatus('parsing');
    setErrorMsg('');

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const result = parseSetupWorkbook(ev.target?.result as ArrayBuffer, { entities, verticals });
        setParsed(result);
        setStatus('preview');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not read that file. Please upload the .xlsx workbook.');
        setStatus('error');
      }
    };
    reader.onerror = () => {
      setErrorMsg('Could not read that file.');
      setStatus('error');
    };
    reader.readAsArrayBuffer(f);
  }

  function applyImport() {
    if (!parsed) return;
    // The company goes in first: naming it also registers it as the first
    // entity, which the Entities sheet then merges into rather than duplicates.
    if (parsed.payload.company) store.updateCompany(parsed.payload.company);
    store.importMasters(parsed.payload);
    store.addImportRecord({
      id: uid(), entity: 'Setup Masters Workbook', count: parsed.totalRows,
      date: new Date().toISOString(), status: 'completed',
    });
    setStatus('done');
    toast.success(`Setup complete — ${parsed.totalRows} records imported across ${parsed.results.filter((r) => r.rows > 0).length} masters`);
  }

  function reset() {
    setFile(null); setParsed(null); setStatus('idle'); setErrorMsg('');
  }

  return (
    <div className="w-full">
      <div className="flex items-center gap-2 mb-1">
        <Settings2 className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">Setup Your Masters</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Download one workbook, fill it in, and upload it back. Every master is populated automatically —
        no need to configure them one by one. You can still configure any master manually from the other Admin tabs.
      </p>

      {/* Hierarchy reminder */}
      <div className="card-bold p-5 mb-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-3">The Setup Hierarchy</div>
        <div className="flex items-center gap-2 flex-wrap">
          <HierStep icon={Building2} n={1} label="Entities" count={entities.length} color="#DC2626" sub="your company is one already" />
          <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <HierStep icon={Layers} n={2} label="Verticals" count={verticals.length} color="#8b5cf6" sub="each belongs to an Entity" />
          <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <HierStep icon={Package} n={3} label="Products" count={products.length} color="#3b82f6" sub="inherit Entity via Vertical" />
        </div>
      </div>

      {/* Step 1 — Download */}
      <div className="card-bold p-5 mb-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-[240px]">
            <div className="text-xs font-bold mb-1">Step 1 — Download the setup workbook</div>
            <p className="text-[11px] text-muted-foreground">
              Five sheets, in the order setup happens: Company Details → Entities → Verticals →
              Products → Salesperson. Country, state, city, entity and vertical are all dropdowns
              inside the file, so there is nothing to spell correctly.
            </p>
          </div>
          <button onClick={async () => {
            try {
              // If the company is already named in the app, the workbook comes
              // pre-filled — including the entity dropdowns.
              await downloadSetupWorkbook({ companyName: store.company?.company_name });
              toast.success('Setup workbook downloaded');
            } catch {
              toast.error('Could not build the workbook');
            }
          }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 transition whitespace-nowrap">
            <Download className="w-3.5 h-3.5" /> Download Workbook
          </button>
        </div>

        {/* Sheet listing */}
        <div className="mt-3 border border-border rounded-lg overflow-hidden">
          <table className="w-full text-[11px]">
            <thead><tr className="bg-muted/30">
              <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground w-16">Sheet</th>
              <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Covers</th>
              <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Fields</th>
            </tr></thead>
            <tbody>
              {SETUP_SHEETS.map((s, i) => (
                <tr key={s.name} className="border-t border-border/50">
                  <td className="px-3 py-1.5 text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-1.5 font-semibold whitespace-nowrap">{s.name}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{s.columns.join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-muted-foreground mt-2.5">
          Nothing else needs a sheet — payment terms, lead sources, resolutions and email templates
          are already set up, and are managed here in the Admin panel.
        </p>
      </div>

      {/* Step 2 — Upload */}
      <div className="card-bold p-5">
        <div className="text-xs font-bold mb-1">Step 2 — Upload the completed workbook</div>
        <p className="text-[11px] text-muted-foreground mb-3">
          Every sheet is read in hierarchy order. Re-uploading updates existing records by name rather than duplicating them.
        </p>

        {status === 'idle' && (
          <label className="flex flex-col items-center justify-center gap-2 py-8 rounded-lg border-2 border-dashed border-border hover:border-bss-red hover:bg-red-50/20 dark:hover:bg-red-950/10 cursor-pointer transition">
            <Upload className="w-6 h-6 text-muted-foreground" />
            <span className="text-xs font-semibold">Click To Upload Your Workbook</span>
            <span className="text-[10px] text-muted-foreground">.xlsx or .xls</span>
            <input type="file" accept=".xlsx,.xls" onChange={handleFile} className="hidden" />
          </label>
        )}

        {status === 'parsing' && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <div className="w-4 h-4 border-2 border-bss-red/30 border-t-bss-red rounded-full animate-spin" />
            Reading Workbook…
          </div>
        )}

        {status === 'error' && (
          <div className="py-6 text-center">
            <AlertTriangle className="w-7 h-7 text-bss-red mx-auto mb-2" />
            <div className="text-xs font-bold text-bss-red mb-1">Could Not Read The Workbook</div>
            <div className="text-[11px] text-muted-foreground mb-3">{errorMsg}</div>
            <button onClick={reset} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Try Again</button>
          </div>
        )}

        {status === 'preview' && parsed && (
          <div>
            <div className="flex items-center gap-2 text-[11px] mb-2 bg-muted/20 rounded-lg px-3 py-2">
              <FileSpreadsheet className="w-3.5 h-3.5 text-muted-foreground" />
              <strong>{file?.name}</strong>
              <span className="text-muted-foreground">· {parsed.totalRows} records ready</span>
              {parsed.totalErrors > 0 && <span className="text-amber-600 font-semibold">· {parsed.totalErrors} skipped</span>}
            </div>

            <div className="border border-border rounded-lg overflow-hidden mb-3">
              <table className="w-full text-[11px]">
                <thead><tr className="bg-muted/30">
                  <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Master</th>
                  <th className="text-right px-3 py-1.5 font-semibold text-muted-foreground w-20">Records</th>
                  <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Status</th>
                </tr></thead>
                <tbody>
                  {parsed.results.map((r) => (
                    <tr key={r.sheet} className="border-t border-border/50">
                      <td className="px-3 py-1.5 font-semibold">{r.sheet}</td>
                      <td className="px-3 py-1.5 text-right font-bold">{r.rows}</td>
                      <td className="px-3 py-1.5">
                        {!r.found ? <span className="text-muted-foreground">Sheet Not In File</span>
                          : r.errors.length > 0 ? <span className="text-amber-600">{r.errors.length} row(s) skipped</span>
                          : r.rows > 0 ? <span className="text-green-600 font-semibold">Ready</span>
                          : <span className="text-muted-foreground">Empty</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {parsed.totalErrors > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 mb-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-400 mb-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" /> Rows that could not be placed in the hierarchy
                </div>
                <ul className="space-y-0.5 max-h-[160px] overflow-auto">
                  {parsed.results.flatMap((r) => r.errors.map((e, i) => (
                    <li key={`${r.sheet}-${i}`} className="text-[10px] text-amber-700 dark:text-amber-400">
                      <strong>{r.sheet}</strong> — {e}
                    </li>
                  )))}
                </ul>
              </div>
            )}

            <div className="flex gap-2">
              <button onClick={applyImport} disabled={parsed.totalRows === 0}
                className="px-4 py-2 rounded-md text-xs font-semibold bg-green-600 text-white hover:bg-green-700 disabled:opacity-40 transition">
                Import {parsed.totalRows} Records
              </button>
              <button onClick={reset} className="px-3 py-2 rounded-md text-xs font-semibold border border-border hover:bg-muted transition">Cancel</button>
            </div>
          </div>
        )}

        {status === 'done' && (
          <div className="flex flex-col items-center gap-2 py-8">
            <CheckCircle className="w-9 h-9 text-green-500" />
            <div className="text-sm font-bold text-green-600">Your Masters Are Set Up</div>
            <div className="text-[11px] text-muted-foreground">
              {entities.length} entities · {verticals.length} verticals · {products.length} products
            </div>
            <button onClick={reset} className="mt-2 px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 transition">
              Upload Another Workbook
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function HierStep({ icon: Icon, n, label, count, color, sub }: {
  icon: React.ElementType; n: number; label: string; count: number; color: string; sub?: string;
}) {
  return (
    <div className="flex-1 min-w-[150px] rounded-lg border border-border px-3 py-2">
      <div className="flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5" style={{ color }} />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Level {n}</span>
      </div>
      <div className="text-xs font-bold mt-0.5">{label}</div>
      <div className="text-[10px]" style={{ color }}>{count} configured</div>
      {sub && <div className="text-[9px] text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}
