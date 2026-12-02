import { useMemo, useState, useEffect, Fragment } from 'react';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate, todayISO } from '@/utils';
import {
  buildRollup, derivePeriodEnd, cycleStart, monthsBetween, monthsPerCycle,
  type PromisedValues, type SegmentValues,
} from '@/services/targetEngine';
import type { TargetPeriod } from '@/types';
import type { PeriodContext } from './shared';
import { Select } from '@/components/shared/Select';
import {
  Building2, Layers, ChevronDown, ChevronRight, Info, Calculator,
  ChevronLeft, AlertTriangle,
} from 'lucide-react';

/** The unit the totals are shown in. Every target is converted into it. */
type Basis = TargetPeriod;

const BASES: Array<{ value: Basis; label: string }> = [
  { value: 'Weekly', label: 'Weekly' },
  { value: 'Monthly', label: 'Monthly' },
  { value: 'Quarterly', label: 'Quarterly' },
  { value: 'Yearly', label: 'Yearly' },
];

/** Start of the cycle containing a date, for a given basis. */
function cycleStartFor(date: string, basis: TargetPeriod): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  switch (basis) {
    case 'Weekly': dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7)); break;
    case 'Monthly': dt.setDate(1); break;
    case 'Quarterly': dt.setMonth(Math.floor(dt.getMonth() / 3) * 3, 1); break;
    case 'Yearly': dt.setMonth(0, 1); break;
  }
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${dt.getFullYear()}-${mm}-${dd}`;
}

function fyRange(): [string, string] {
  const now = new Date();
  const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return [`${y}-04-01`, `${y + 1}-03-31`];
}

/** The promised columns shown for every level of the hierarchy. */
const COLUMNS: Array<{ key: keyof SegmentValues; label: string; color: string }> = [
  { key: 'quote_total', label: 'Quotes', color: '#f59e0b' },
  { key: 'po_total', label: 'Purchase Orders', color: '#8b5cf6' },
  { key: 'sales_value', label: 'Sales', color: '#3b82f6' },
  { key: 'collection_value', label: 'Collection', color: '#16a34a' },
];

/** Total promised value across every tab. */
const grandTotal = (p: PromisedValues) =>
  p.total.quote_total + p.total.po_total + p.total.sales_value + p.total.collection_value;

/**
 * SALES BREAK UP — a calculated area, not a form.
 *
 * Nothing is entered here. Every number is the sum of what was planned in
 * Sales Totality: each Entity shows the total promised value across all four
 * tabs, with each of its Verticals listed beneath it, and a Company total
 * at the bottom.
 */
export function SalesBreakupSection({ period, startDate, endDate }: PeriodContext) {
  const store = useDataStore();
  const { targets, leads } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];
  const paymentTerms = store.paymentTerms || [];

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [showActuals, setShowActuals] = useState(false);

  // ─── This section's own filter ────────────────────────────
  // Basis decides WHICH plans count; From/To decide the window they are
  // measured over. Seeded from the planning period, then independent.
  const [basis, setBasis] = useState<Basis>(period);
  const [from, setFrom] = useState(startDate);
  const [to, setTo] = useState(endDate);
  const [touched, setTouched] = useState(false);

  // Follow the planning period until the user takes control of the filter.
  useEffect(() => {
    if (touched) return;
    setBasis(period); setFrom(startDate); setTo(endDate);
  }, [period, startDate, endDate, touched]);

  const edit = <T,>(set: (v: T) => void) => (v: T) => { setTouched(true); set(v); };

  /** Move the window one cycle back or forward, on the selected basis. */
  function stepCycle(dir: -1 | 1) {
    const b: TargetPeriod = basis;
    const nextFrom = cycleStart(cycleStartFor(from, b), b, dir);
    setTouched(true);
    setFrom(nextFrom);
    setTo(derivePeriodEnd(nextFrom, b));
  }

  function applyPreset(kind: 'cycle' | 'fy' | 'ytd') {
    setTouched(true);
    if (kind === 'fy') { const [a, b] = fyRange(); setFrom(a); setTo(b); return; }
    if (kind === 'ytd') { setFrom(`${new Date().getFullYear()}-01-01`); setTo(todayISO()); return; }
    const b: TargetPeriod = basis;
    const s = cycleStartFor(todayISO(), b);
    setFrom(s); setTo(derivePeriodEnd(s, b));
  }

  // Every target counts, whatever unit it was entered in — each one is
  // converted into the window being viewed.
  const scopedPlans = useMemo(
    () => targets.filter((p) => p.start_date <= to),
    [targets, to],
  );

  // How much of a cycle the window covers, for the "what am I looking at" line.
  const monthsInWindow = useMemo(() => monthsBetween(from, to), [from, to]);

  const rollup = useMemo(() => buildRollup({
    entities, verticals, products, leads, paymentTerms,
    plans: scopedPlans, from, to,
  }), [entities, verticals, products, leads, paymentTerms, scopedPlans, from, to]);

  const invalidRange = !!from && !!to && from > to;

  // Only show entities that actually have something planned beneath them.
  const planned = rollup.entities.filter((e) => e.verticals.some((v) => v.plans.length > 0));

  const th = "px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border whitespace-nowrap";

  return (
    <div>
      <div className="flex items-center gap-2 mb-1 flex-wrap">
        <Calculator className="w-4 h-4 text-bss-red" />
        <h2 className="text-sm font-bold">Sales Break Up</h2>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground bg-muted/40 px-1.5 py-0.5 rounded">Calculated</span>
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        Everything set in Sales Totality, totalled automatically. Each Entity shows the total promised value across
        every tab, with its Verticals listed beneath. Nothing on this screen is entered by hand.
      </p>

      {/* ── Filter: which plans, over which window ── */}
      <div className="card-bold px-3 py-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Basis</span>
          <Select value={basis} onChange={(e) => edit(setBasis)(e.target.value as Basis)}
            className="px-2 py-[5px] rounded-md border border-border text-[11px] bg-card "
            title="Which Target Plans To Include">
            {BASES.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </Select>

          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold ml-2">From</span>
          <input type="date" value={from} onChange={(e) => edit(setFrom)(e.target.value)}
            className="px-2 py-[5px] rounded-md border border-border text-[11px] bg-card " />
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">To</span>
          <input type="date" value={to} onChange={(e) => edit(setTo)(e.target.value)}
            className="px-2 py-[5px] rounded-md border border-border text-[11px] bg-card " />

          <div className="flex items-center gap-1 ml-1">
            <button onClick={() => stepCycle(-1)} className="p-1.5 rounded-md border border-border hover:bg-muted" title="Previous Cycle">
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => stepCycle(1)} className="p-1.5 rounded-md border border-border hover:bg-muted" title="Next Cycle">
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 ml-auto">
            <button onClick={() => applyPreset('cycle')} className="px-2 py-1 rounded-md text-[10px] font-semibold border border-border hover:bg-muted">Current</button>
            <button onClick={() => applyPreset('ytd')} className="px-2 py-1 rounded-md text-[10px] font-semibold border border-border hover:bg-muted">YTD</button>
            <button onClick={() => applyPreset('fy')} className="px-2 py-1 rounded-md text-[10px] font-semibold border border-border hover:bg-muted">This FY</button>
            {touched && (
              <button onClick={() => { setTouched(false); setBasis(period); setFrom(startDate); setTo(endDate); }}
                className="px-2 py-1 rounded-md text-[10px] font-semibold bg-bss-red/10 text-bss-red border border-bss-red/30 hover:bg-bss-red/20">
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mt-1.5 pt-1.5 border-t border-border/50 flex items-center gap-3 flex-wrap">
          <span className="text-[10px] text-muted-foreground">
            Promised value from <strong className="text-foreground">{fmtDate(from)}</strong> to{' '}
            <strong className="text-foreground">{fmtDate(to)}</strong>
            {' · '}<strong className="text-foreground">{scopedPlans.length}</strong> target{scopedPlans.length === 1 ? '' : 's'}
            {' · '}covering <strong className="text-foreground">{(monthsInWindow / monthsPerCycle(basis)).toFixed(2).replace(/\.00$/, '')}</strong> {basis.toLowerCase().replace('ly', '')}
            {(monthsInWindow / monthsPerCycle(basis)) === 1 ? '' : 's'}
          </span>
          <label className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={showActuals} onChange={(e) => setShowActuals(e.target.checked)} />
            Show Actual Alongside Promised
          </label>
        </div>
      </div>

      {invalidRange && (
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2 mb-3 text-[11px] text-bss-red flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5" /> The From date is after the To date — no periods fall inside this range.
        </div>
      )}

      {scopedPlans.length === 0 ? (
        <div className="text-center py-10 text-xs text-muted-foreground border border-dashed border-border rounded-xl">
          {targets.length === 0
            ? 'No targets set yet. Set them in the Sales Totality section and they will total up here.'
            : 'No target plans fall inside this filter. Widen the date range or change the basis.'}
        </div>
      ) : (
        <>

          <div className="card-bold overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-muted/30">
                  <th className={`${th} text-left`}>Entity / Vertical</th>
                  {COLUMNS.map((c) => (
                    <th key={String(c.key)} className={`${th} text-right`}>{c.label}</th>
                  ))}
                  <th className={`${th} text-right`}>Total Promised</th>
                </tr>
              </thead>
              <tbody>
                {planned.map((e) => {
                  const open = !collapsed[e.entity.id];
                  const own = e.verticals.filter((v) => v.plans.length > 0);
                  return (
                    <Fragment key={e.entity.id}>
                      {/* Entity — total promised across every tab, summed from its verticals */}
                      <tr className="bg-muted/40 cursor-pointer hover:bg-muted/60"
                        onClick={() => setCollapsed((x) => ({ ...x, [e.entity.id]: open }))}>
                        <td className="px-3 py-2 font-bold">
                          <span className="inline-flex items-center gap-1.5">
                            {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            <Building2 className="w-3 h-3 text-bss-red" />{e.entity.name}
                            <span className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground">
                              {own.length} vertical{own.length === 1 ? '' : 's'} · auto
                            </span>
                          </span>
                        </td>
                        {COLUMNS.map((c) => (
                          <td key={String(c.key)} className="px-3 py-2 text-right font-bold">
                            {fmtCur(e.promised.total[c.key])}
                            {showActuals && <ActualUnder promised={e.promised.total[c.key]} actual={actualFor(c.key, e.actual.total)} />}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right font-extrabold text-bss-red">{fmtCur(grandTotal(e.promised))}</td>
                      </tr>

                      {/* Each vertical's promised value, per tab */}
                      {open && own.map((v) => (
                        <tr key={v.vertical.id} className="hover:bg-muted/20 border-b border-border/40">
                          <td className="px-3 py-2 pl-10">
                            <span className="inline-flex items-center gap-1.5">
                              <Layers className="w-3 h-3 text-purple-500" />{v.vertical.name}
                            </span>
                          </td>
                          {COLUMNS.map((c) => (
                            <td key={String(c.key)} className="px-3 py-2 text-right">
                              {fmtCur(v.promised.total[c.key])}
                              {showActuals && <ActualUnder promised={v.promised.total[c.key]} actual={actualFor(c.key, v.actual.total)} />}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right font-bold">{fmtCur(grandTotal(v.promised))}</td>
                        </tr>
                      ))}
                    </Fragment>
                  );
                })}

                {/* Company — the sum of every entity */}
                <tr className="bg-gray-900 text-white font-bold">
                  <td className="px-3 py-2 text-white">COMPANY TOTAL</td>
                  {COLUMNS.map((c) => (
                    <td key={String(c.key)} className="px-3 py-2 text-right text-white">
                      {fmtCur(rollup.promised.total[c.key])}
                      {showActuals && (
                        <div className="text-[9px] font-normal text-gray-400">
                          actual {fmtCur(actualFor(c.key, rollup.actual.total))}
                        </div>
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right text-white text-sm">{fmtCur(grandTotal(rollup.promised))}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Company headline */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 mt-3">
            {COLUMNS.map((c) => (
              <div key={String(c.key)} className="card-bold p-5">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{c.label}</div>
                <div className="text-lg font-extrabold" style={{ color: c.color }}>{fmtCur(rollup.promised.total[c.key])}</div>
                <div className="text-[10px] text-muted-foreground">Promised Company-Wide</div>
              </div>
            ))}
            <div className="bg-gray-900 text-white rounded-xl border border-gray-900 p-3">
              <div className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">Total Promised</div>
              <div className="text-lg font-extrabold">{fmtCur(grandTotal(rollup.promised))}</div>
              <div className="text-[10px] text-gray-400">Every Tab, Every Vertical</div>
            </div>
          </div>

          <p className="text-[10px] text-muted-foreground mt-3 flex items-start gap-1">
            <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
            Quote and PO totals are Average Value × Count. Total Promised adds all four tabs together.
            A recurring plan contributes once per cycle inside the range, growing by its Grow % each time
            . A target set in any period covers this window automatically —
            a monthly target of ₹1,000 reads ₹3,000 across a quarter, and part periods count their share of the days.
          </p>
        </>
      )}
    </div>
  );
}

/** Map a promised column onto the matching actual figure. */
function actualFor(key: keyof SegmentValues, actual: { quote_value: number; po_value: number; sales_value: number; collection_value: number }): number {
  switch (key) {
    case 'quote_total': return actual.quote_value;
    case 'po_total': return actual.po_value;
    case 'sales_value': return actual.sales_value;
    case 'collection_value': return actual.collection_value;
    default: return 0;
  }
}

function ActualUnder({ promised, actual }: { promised: number; actual: number }) {
  const pctVal = promised > 0 ? Math.round((actual / promised) * 100) : 0;
  return (
    <div className="text-[9px] font-normal text-muted-foreground">
      actual {fmtCur(actual)}
      {promised > 0 && <span className={pctVal >= 100 ? ' text-green-600' : ' text-amber-600'}> · {pctVal}%</span>}
    </div>
  );
}
