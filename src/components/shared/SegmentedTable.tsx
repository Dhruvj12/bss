import { fmtCur } from '@/utils';

/**
 * The standard Promised vs Actual layout.
 *
 *   | Row | NEW CUSTOMERS            | EXISTING CUSTOMERS       | TOTAL                    |
 *   |     | Prom Act CumP CumA Var   | Prom Act CumP CumA Var   | Prom Act CumP CumA Var   |
 *
 * Used unchanged by the main table and by the drill-down sidebar, so the two
 * always read the same way.
 */

export interface SegmentCell {
  promised: number;
  actual: number;
  cumPromised: number;
  cumActual: number;
}

export interface SegmentedRow {
  key: string;
  label: string;
  currency: boolean;
  new: SegmentCell;
  existing: SegmentCell;
  total: SegmentCell;
}

// Segments are told apart by a tinted band and a coloured underline rather
// than three saturated blocks — the figures should be the loudest thing here.
export const GROUPS = [
  { key: 'new' as const, label: 'New Customers', bg: 'bg-green-500/10 text-green-700 dark:text-green-400 border-b-2 border-b-green-500/60' },
  { key: 'existing' as const, label: 'Existing Customers', bg: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-b-2 border-b-blue-500/60' },
  { key: 'total' as const, label: 'Total', bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-500 border-b-2 border-b-amber-500/60' },
];

const SUB_COLS = ['Promised', 'Actual', 'Cum Promised', 'Cum Actual', 'Variance'];

export function SegmentedTable({ rows, onRowClick, firstColLabel = 'Metric', compact }: {
  rows: SegmentedRow[];
  onRowClick?: (key: string) => void;
  firstColLabel?: string;
  compact?: boolean;
}) {
  /* The first column is frozen while the figures scroll under it. Every
     frozen cell must be OPAQUE and sit above the row it belongs to, or the
     data slides visibly through the label — and the header cells must sit
     above the body cells for the same reason. `bg-card` rather than a grey:
     a translucent fill is exactly what was showing through. */
  const frozen = 'sticky left-0 w-[120px] min-w-[120px] bg-card border-r-2 border-ink-soft';
  const th = `px-2 py-1.5 ${compact ? 'text-[8px]' : 'text-[9px]'} uppercase tracking-wider font-semibold border-b border-border whitespace-nowrap`;
  const tc = `px-2 py-1.5 ${compact ? 'text-[10px]' : 'text-[11px]'} border-b border-border/30 whitespace-nowrap text-right`;

  return (
    <div className="overflow-x-auto">
    <table className="w-full">
      <thead>
        <tr>
          {/* First column is deliberately narrow so the figures get the room */}
          <th className={`${th} text-left ${frozen} z-30`} />
          {GROUPS.map((g) => (
            <th key={g.key} colSpan={5} className={`${th} text-center ${g.bg}`}>
              {g.label.toUpperCase()}
            </th>
          ))}
        </tr>
        <tr className="bg-card">
          <th className={`${th} text-left ${frozen} z-30`}>{firstColLabel}</th>
          {GROUPS.map((g) =>
            SUB_COLS.map((c) => (
              <th key={`${g.key}-${c}`} className={`${th} text-right text-muted-foreground min-w-[86px]`}>{c}</th>
            )))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && (
          <tr><td colSpan={16} className="px-3 py-8 text-center text-xs text-muted-foreground">No Data For This Period</td></tr>
        )}
        {rows.map((r) => (
          <tr key={r.key}
            className={`hover:bg-muted/20 ${onRowClick ? 'cursor-pointer' : ''}`}
            onClick={onRowClick ? () => onRowClick(r.key) : undefined}
            title={onRowClick ? 'Open The Period-By-Period Breakdown' : undefined}>
            <td className={`px-2 py-1.5 ${compact ? 'text-[10px]' : 'text-[11px]'} font-semibold border-b border-border/30 ${frozen} z-20`}>
              {r.label}
            </td>
            {GROUPS.map((g) => {
              const c = r[g.key];
              const variance = c.cumActual - c.cumPromised;
              const f = (n: number) => r.currency ? fmtCur(n) : String(n);
              return (
                <Fragmentish key={g.key}>
                  <td className={tc}>{f(c.promised)}</td>
                  <td className={`${tc} font-bold`}>{f(c.actual)}</td>
                  <td className={`${tc} text-muted-foreground`}>{f(c.cumPromised)}</td>
                  <td className={`${tc} text-muted-foreground`}>{f(c.cumActual)}</td>
                  <td className={`${tc} font-bold ${variance >= 0 ? 'text-green-600' : 'text-bss-red'}`}>
                    {variance < 0 ? `(${f(Math.abs(variance))})` : f(variance)}
                  </td>
                </Fragmentish>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

/** Groups five cells without introducing a DOM node inside <tr>. */
function Fragmentish({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
