import { useNavigate } from 'react-router-dom';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate } from '@/utils';
import { toast } from 'sonner';
import { promisedForOccurrence, derivePeriodEnd } from '@/services/targetEngine';
import { Target, AlertTriangle, Trash2, ArrowRight } from 'lucide-react';

/**
 * Read-only administration view of every target plan.
 * Planning itself happens in the Targets module — this is the audit list.
 */
export function TargetAdmin() {
  const navigate = useNavigate();
  const store = useDataStore();
  const { targets, removeTarget } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];

  const entityName = (id: string) => entities.find((e) => e.id === id)?.name || '—';
  const verticalName = (id: string) => verticals.find((v) => v.id === id)?.name || '—';

  const sorted = [...targets].sort((a, b) =>
    entityName(a.entity_id).localeCompare(entityName(b.entity_id)) ||
    verticalName(a.vertical_id).localeCompare(verticalName(b.vertical_id)));

  return (
    <div>
      <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-bss-red" />
          <h3 className="text-sm font-bold">Target Plans</h3>
        </div>
        <button onClick={() => navigate('/targets')}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700">
          Open Target Planning <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        One plan per Entity + Vertical + Period. Each plan recurs automatically; promised values shown are for the first cycle.
      </p>

      {targets.length === 0 ? (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-bold text-amber-700">No Target Plans Configured</div>
            <div className="text-xs text-amber-600 mt-1">
              Open Target Planning and work through Period → Entity → Vertical to create one.
            </div>
          </div>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="bg-muted/30">
              {['Entity', 'Vertical', 'Period', 'Cycle', 'Grow %', 'Quotes', 'Purchase Orders', 'Sales', 'Collection', ''].map((h) => (
                <th key={h} className="text-left px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border whitespace-nowrap">{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {sorted.map((t) => {
                const p = promisedForOccurrence(t, 0).total;
                return (
                  <tr key={t.id} className="border-b border-border/50 hover:bg-muted/20">
                    <td className="px-3 py-2 font-semibold whitespace-nowrap">{entityName(t.entity_id)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{verticalName(t.vertical_id)}</td>
                    <td className="px-3 py-2">{t.period}</td>
                    <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                      {fmtDate(t.start_date)} → {fmtDate(t.end_date || derivePeriodEnd(t.start_date, t.period))}
                    </td>
                    <td className="px-3 py-2">{t.grow_pct ? `+${t.grow_pct}%` : '—'}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{p.quote_count} × {fmtCur(p.avg_quote_value)} = <strong>{fmtCur(p.quote_total)}</strong></td>
                    <td className="px-3 py-2 whitespace-nowrap">{p.po_count} × {fmtCur(p.avg_po_value)} = <strong>{fmtCur(p.po_total)}</strong></td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtCur(p.sales_value)}{p.sales_qty ? ` · ${p.sales_qty} qty` : ''}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtCur(p.collection_value)}</td>
                    <td className="px-3 py-2">
                      <button onClick={() => { removeTarget(t.id); toast.success('Plan removed'); }}
                        className="text-muted-foreground hover:text-bss-red"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
