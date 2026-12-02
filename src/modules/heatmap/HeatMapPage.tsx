import { useState, useEffect, useMemo } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader } from '@/components/shared/Page';
import { type HeatMapValue } from '@/types';

const HMAP_VALS: HeatMapValue[] = ['Purchased', 'Interested', 'Opportunity', 'Competitor', 'N/A'];

// Colors that work in both light and dark mode
const CELL_STYLES: Record<HeatMapValue, { bg: string; darkBg: string; text: string; darkText: string }> = {
  Purchased:  { bg: '#16a34a', darkBg: '#16a34a', text: '#fff', darkText: '#fff' },
  Interested: { bg: '#f59e0b', darkBg: '#d97706', text: '#fff', darkText: '#fff' },
  Opportunity:{ bg: '#fb923c', darkBg: '#ea580c', text: '#fff', darkText: '#fff' },
  Competitor: { bg: '#DC2626', darkBg: '#DC2626', text: '#fff', darkText: '#fff' },
  'N/A':      { bg: '#e5e7eb', darkBg: '#374151', text: '#9ca3af', darkText: '#6b7280' },
};

export function HeatMapPage() {
  const { setActiveModule, setModalOpen } = useAppStore();
  const { leads, products, heatmapCells, updateHeatmapCell } = useDataStore();
  useEffect(() => { setActiveModule('heatmap'); }, [setActiveModule]);
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const isDark = document.documentElement.classList.contains('dark');

  // Build heat map: auto-detect from CRM + manual overrides
  const { rows, prodList } = useMemo(() => {
    const map: Record<string, Record<string, HeatMapValue>> = {};
    leads.forEach((l) => {
      if (!map[l.organization]) map[l.organization] = {};
      l.product_ids.forEach((pid) => {
        if (['Order', 'Collection'].includes(l.stage)) map[l.organization][pid] = 'Purchased';
        else if (!map[l.organization][pid]) map[l.organization][pid] = 'Interested';
      });
    });
    heatmapCells.forEach((c) => {
      if (!map[c.customer_name]) map[c.customer_name] = {};
      map[c.customer_name][c.product_id] = c.value;
    });
    const prodList = products.filter((p) => p.is_active);
    return { rows: Object.entries(map).map(([cust, prods]) => ({ cust, prods })).sort((a, b) => a.cust.localeCompare(b.cust)), prodList };
  }, [leads, heatmapCells, products]);

  /**
   * The grid, flattened two ways: the matrix as it appears, and one row per
   * customer-and-product so the data can be pivoted or filtered elsewhere.
   */
  const exportPages = useMemo(() => [{
    name: 'Heat Map',
    sections: [
      { title: 'Summary', meta: [
        ['Customers', rows.length],
        ['Products', prodList.length],
        ['Exported', new Date().toLocaleString('en-IN')],
      ] as Array<[string, string | number]> },
      {
        title: 'Coverage Grid',
        columns: [
          { key: 'customer', label: 'Customer' },
          ...prodList.map((p) => ({ key: p.id, label: p.name })),
        ],
        rows: rows.map((r: any) => ({
          customer: r.cust,
          ...Object.fromEntries(prodList.map((p) => [p.id, r.prods[p.id] || 'N/A'])),
        })),
      },
      {
        title: 'One Row Per Customer And Product',
        columns: [
          { key: 'customer', label: 'Customer' },
          { key: 'product', label: 'Product / Service' },
          { key: 'status', label: 'Status' },
        ],
        rows: rows.flatMap((r: any) => prodList.map((p) => ({
          customer: r.cust, product: p.name, status: r.prods[p.id] || 'N/A',
        }))),
      },
    ],
  }], [rows, prodList]);

  return (
    <div>
      <PageHeader
        title="Heat Map"
        purpose="Which customers have bought what, and where the gaps are."
        exportPages={exportPages}
      />
      <p className="text-xs text-muted-foreground mb-4">Cross-sell view. Purchased is derived from orders; the rest is human-flagged intent.</p>

      {/* Legend */}
      <div className="card-bold p-5 mb-4 inline-flex gap-4 items-center">
        {HMAP_VALS.filter((v) => v !== 'N/A').map((val) => {
          const s = CELL_STYLES[val];
          return (
            <div key={val} className="flex items-center gap-1.5 text-xs font-medium">
              <div className="w-4 h-4 rounded" style={{ background: isDark ? s.darkBg : s.bg }} />
              <span>{val}</span>
            </div>
          );
        })}
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <div className="w-4 h-4 rounded bg-gray-200 dark:bg-gray-700" />
          <span>N/A</span>
        </div>
      </div>

      {/* Table */}
      <div className="card-bold overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="text-left px-4 py-3 text-xs font-bold border-b border-border bg-muted/20 /50 sticky left-0 z-10 min-w-[160px]" />
              {prodList.map((p) => (
                <th key={p.id} className="px-3 py-3 text-[11px] font-bold text-center border-b border-border bg-muted/20 /50 whitespace-nowrap min-w-[130px]">
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.cust} className="border-b border-border/50 hover:bg-muted/10 dark:hover:bg-gray-700/10">
                <td className="px-4 py-2.5 text-xs font-semibold sticky left-0 bg-card z-[1] border-r border-border/30">
                  {row.cust}
                </td>
                {prodList.map((p) => {
                  const val = row.prods[p.id] as HeatMapValue | undefined;
                  const cellKey = `${row.cust}::${p.id}`;
                  const isActive = activeCell === cellKey;
                  const s = val ? CELL_STYLES[val] : CELL_STYLES['N/A'];

                  return (
                    <td key={p.id} className="px-1.5 py-1.5 text-center relative">
                      <button
                        onClick={() => setActiveCell(isActive ? null : cellKey)}
                        className="w-full py-2 px-2 rounded-md text-[11px] font-semibold transition-transform hover:scale-[1.03] active:scale-95"
                        style={{
                          background: isDark ? s.darkBg : s.bg,
                          color: isDark ? s.darkText : s.text,
                        }}
                      >
                        {val || '—'}
                      </button>

                      {/* Actions popup */}
                      {isActive && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center scrim" onClick={(e) => { e.stopPropagation(); setActiveCell(null); }}>
                          <div className="bg-card border border-border rounded-xl shadow-2xl p-3 min-w-[200px]" onClick={(e) => e.stopPropagation()}>
                            <div className="text-xs font-bold mb-2">{row.cust} × {p.name}</div>
                          <div className="text-[9px] text-muted-foreground font-semibold uppercase px-2 mb-1">Set Value</div>
                          {HMAP_VALS.map((hv) => {
                            const hs = CELL_STYLES[hv];
                            return (
                              <button key={hv} onClick={() => { updateHeatmapCell(row.cust, p.id, hv); setActiveCell(null); }}
                                className="flex items-center gap-2 w-full px-2 py-1.5 rounded text-[11px] font-semibold hover:bg-muted dark:hover:bg-gray-700 transition text-left">
                                <div className="w-3 h-3 rounded" style={{ background: isDark ? hs.darkBg : hs.bg }} />
                                {hv}
                              </button>
                            );
                          })}
                          <div className="border-t border-border my-1" />
                          <div className="text-[9px] text-muted-foreground font-semibold uppercase px-2 mb-1">Quick Actions</div>
                          <button onClick={() => { setModalOpen('meeting'); setActiveCell(null); }} className="w-full px-2 py-1.5 rounded text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-muted dark:hover:bg-gray-700 text-left">+ Create Meeting</button>
                          <button onClick={() => { setModalOpen('lead'); setActiveCell(null); }} className="w-full px-2 py-1.5 rounded text-[10px] font-semibold text-green-600 dark:text-green-400 hover:bg-muted dark:hover:bg-gray-700 text-left">+ Create Lead</button>
                        </div></div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Click-away */}
      {activeCell && <div className="fixed inset-0 z-10" onClick={() => setActiveCell(null)} />}
    </div>
  );
}
