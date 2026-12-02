import { useState, useEffect, useMemo, Fragment } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { useHierarchyFilter } from '@/hooks/useHierarchyFilter';
import { HierarchyFilterBar } from '@/components/shared/HierarchyFilterBar';
import { SegmentedTable, type SegmentedRow } from '@/components/shared/SegmentedTable';
import { PageHeader } from '@/components/shared/Page';
import { useScopeMeta } from '@/hooks/useScopeMeta';
import { fmtCur, fmtDate, todayISO } from '@/utils';
import {
  buildRollup, collectionPercent, METRICS, promisedMetric, actualMetric,
  rangeFactor, promisedInRange,
  type TargetFn,
} from '@/services/targetEngine';
import {
  buildActivityRollup, newCustomerRows, existingCustomerRows, channelRows,
  type ActivityComparison,
} from '@/services/activityEngine';
import { Select } from '@/components/shared/Select';
import {
  Building2, Layers, ChevronRight, ChevronDown, X,
  FileText, ShoppingCart, TrendingUp, IndianRupee, Info, Users, Handshake,
} from 'lucide-react';

// ─── Basis ───────────────────────────────────────────────────
// The unit the page is read in. A target set in any period converts into
// whichever basis is chosen, so nothing extra is ever set.
type Basis = 'Quarterly' | 'Monthly' | 'Weekly' | 'Daily';
const BASES: Basis[] = ['Quarterly', 'Monthly', 'Weekly', 'Daily'];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const QUARTERS = [
  { label: 'Q1 — Jan, Feb, Mar', months: [0, 1, 2] },
  { label: 'Q2 — Apr, May, Jun', months: [3, 4, 5] },
  { label: 'Q3 — Jul, Aug, Sep', months: [6, 7, 8] },
  { label: 'Q4 — Oct, Nov, Dec', months: [9, 10, 11] },
];

const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseISO = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s: string, n: number) => { const d = parseISO(s); d.setDate(d.getDate() + n); return isoOf(d); };
/** 07-Jul-2026 */
const dmy = (s: string) => { const d = parseISO(s); return `${String(d.getDate()).padStart(2, '0')}-${MONTHS_SHORT[d.getMonth()]}-${d.getFullYear()}`; };
/** 07-Jul-2026 (Tue) */
const dmyDay = (s: string) => `${dmy(s)} (${DAY_NAMES[parseISO(s).getDay()]})`;

/** The 52 week-endings of a year, starting from the given date. */
function weekOptions(startDate: string, count = 52) {
  const out: Array<{ end: string; label: string }> = [];
  let end = addDays(startDate, 6);
  for (let i = 0; i < count; i++) {
    out.push({ end, label: `${dmy(end)} (W${i + 1})` });
    end = addDays(end, 7);
  }
  return out;
}

// ─── Tabs ────────────────────────────────────────────────────
const FUNCTIONS: Array<{ key: TargetFn; label: string; icon: React.ElementType; color: string }> = [
  { key: 'quotes', label: 'Value Of Quotes', icon: FileText, color: '#f59e0b' },
  { key: 'purchase_orders', label: 'Purchase Orders', icon: ShoppingCart, color: '#8b5cf6' },
  { key: 'sales', label: 'Value Of Sales', icon: TrendingUp, color: '#3b82f6' },
  { key: 'collection', label: 'Collection', icon: IndianRupee, color: '#16a34a' },
];

const ACTIVITY_TABS = [
  { key: 'customer_activity' as const, label: 'Customer Activities', icon: Users, color: '#0ea5e9' },
  { key: 'channel_activity' as const, label: 'Channel Partners', icon: Handshake, color: '#d97706' },
];

type TabKey = TargetFn | 'customer_activity' | 'channel_activity';
const isActivityTab = (t: TabKey): t is 'customer_activity' | 'channel_activity' =>
  t === 'customer_activity' || t === 'channel_activity';

/**
 * PROMISED VS ACTUAL
 *
 * Promised comes from Set Targets, actual from live records. Every figure is
 * split into New Customers, Existing Customers and their Total, and every
 * metric drills down period by period in the sidebar.
 */
export function PerformancePage() {
  const { setActiveModule } = useAppStore();
  const store = useDataStore();
  const { leads, targets, meetings, channels, callLogs, correspondence } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];
  const paymentTerms = store.paymentTerms || [];
  const activityPlans = store.activityTargets || [];

  useEffect(() => { setActiveModule('performance'); }, [setActiveModule]);

  const scope = useHierarchyFilter();
  const now = new Date();

  const [basis, setBasis] = useState<Basis>('Monthly');
  const [year, setYear] = useState(now.getFullYear());
  const [quarter, setQuarter] = useState(Math.floor(now.getMonth() / 3));
  const [month, setMonth] = useState(now.getMonth());
  const [weekStart, setWeekStart] = useState(todayISO());
  const [weekEnd, setWeekEnd] = useState('');
  const [dayFrom, setDayFrom] = useState(todayISO());
  const [dayTo, setDayTo] = useState(todayISO());
  const [tab, setTab] = useState<TabKey>('quotes');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [sidebar, setSidebar] = useState<string | null>(null);

  const years = [now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];
  const weeks = useMemo(() => weekOptions(weekStart), [weekStart]);

  // The window every figure on the page is measured over.
  const { from, to } = useMemo(() => {
    switch (basis) {
      case 'Quarterly': {
        const m = QUARTERS[quarter].months;
        return { from: isoOf(new Date(year, m[0], 1)), to: isoOf(new Date(year, m[2] + 1, 0)) };
      }
      case 'Monthly':
        return { from: isoOf(new Date(year, month, 1)), to: isoOf(new Date(year, month + 1, 0)) };
      case 'Weekly':
        return { from: weekStart, to: weekEnd || addDays(weekStart, 6) };
      case 'Daily':
        return { from: dayFrom, to: dayTo >= dayFrom ? dayTo : dayFrom };
    }
  }, [basis, year, quarter, month, weekStart, weekEnd, dayFrom, dayTo]);


  const scopedLeads = useMemo(
    () => scope.salespersonId ? leads.filter((l) => l.salesperson_id === scope.salespersonId) : leads,
    [leads, scope.salespersonId],
  );

  /** Money roll-up for any window — used for the period and for cumulative. */
  const rollupFor = useMemo(() => (f: string, t: string) => buildRollup({
    entities, verticals, products, paymentTerms,
    leads: scopedLeads, plans: targets, from: f, to: t,
    entityId: scope.entityId || undefined,
    verticalId: scope.verticalId || undefined,
  }), [entities, verticals, products, paymentTerms, scopedLeads, targets, scope.entityId, scope.verticalId]);

  const activityFor = useMemo(() => (f: string, t: string) => buildActivityRollup({
    entities, verticals, products, meetings, channels,
    leads: scopedLeads,
    callLogs: (callLogs || []) as any,
    correspondence: (correspondence || []) as any,
    plans: activityPlans, from: f, to: t,
    entityId: scope.entityId || undefined,
    verticalId: scope.verticalId || undefined,
  }), [entities, verticals, products, meetings, channels, scopedLeads, callLogs, correspondence, activityPlans, scope.entityId, scope.verticalId]);

  const scopeMeta = useScopeMeta();
  const rollup = useMemo(() => rollupFor(from, to), [rollupFor, from, to]);
  const activityRollup = useMemo(() => activityFor(from, to), [activityFor, from, to]);

  // ─── Rows for the table ───────────────────────────────────
  const rows: SegmentedRow[] = useMemo(() => {
    if (isActivityTab(tab)) {
      const pick = tab === 'customer_activity'
        ? (r: ActivityComparison[]) => r
        : (r: ActivityComparison[]) => r;
      const period = tab === 'customer_activity'
        ? [...newCustomerRows(activityRollup.promised, activityRollup.actual).map((r) => ({ ...r, seg: 'new' as const })),
           ...existingCustomerRows(activityRollup.promised, activityRollup.actual).map((r) => ({ ...r, seg: 'existing' as const }))]
        : channelRows(activityRollup.promised, activityRollup.actual).map((r) => ({ ...r, seg: 'total' as const }));
      const cum = period;   // one window on screen, so the running total is it
      void pick;

      // Activity metrics pair up by label — Meetings, Phone Calls, Emails.
      const labels = Array.from(new Set(period.map((r) => r.label)));
      return labels.map((label) => {
        const cell = (seg: 'new' | 'existing') => {
          const p = period.find((r) => r.label === label && r.seg === seg);
          const c = cum.find((r) => r.label === label && r.seg === seg);
          return { promised: p?.promised || 0, actual: p?.actual || 0, cumPromised: c?.promised || 0, cumActual: c?.actual || 0 };
        };
        if (tab === 'channel_activity') {
          const p = period.find((r) => r.label === label);
          const c = cum.find((r) => r.label === label);
          const zero = { promised: 0, actual: 0, cumPromised: 0, cumActual: 0 };
          const total = { promised: p?.promised || 0, actual: p?.actual || 0, cumPromised: c?.promised || 0, cumActual: c?.actual || 0 };
          return { key: label, label, currency: false, new: zero, existing: zero, total };
        }
        const n = cell('new');
        const e = cell('existing');
        return {
          key: label, label, currency: false, new: n, existing: e,
          total: {
            promised: n.promised + e.promised, actual: n.actual + e.actual,
            cumPromised: n.cumPromised + e.cumPromised, cumActual: n.cumActual + e.cumActual,
          },
        };
      });
    }

    return METRICS[tab].map((m) => {
      const cell = (seg: 'new' | 'existing' | 'total') => ({
        promised: m.inverse ? 0 : promisedMetric(rollup.promised[seg], m.key),
        actual: actualMetric(rollup.actual[seg], m.key),
        // The table shows one window, so its running total is that window.
        cumPromised: m.inverse ? 0 : promisedMetric(rollup.promised[seg], m.key),
        cumActual: actualMetric(rollup.actual[seg], m.key),
      });
      return {
        key: m.key, label: m.label, currency: m.currency,
        new: cell('new'), existing: cell('existing'), total: cell('total'),
      };
    });
  }, [tab, rollup, activityRollup]);

  const hasPlans = isActivityTab(tab) ? activityPlans.length > 0 : targets.length > 0;
  const activeTab = [...FUNCTIONS, ...ACTIVITY_TABS].find((f) => f.key === tab)!;

  // ─── Hierarchy drill-down (Company → Entity → Vertical) ───
  const drillIsCurrency = !isActivityTab(tab);
  const drillLevels = useMemo(() => {
    if (isActivityTab(tab)) {
      const pick = (x: { new_meetings: number; existing_meetings: number; channel_meetings: number }) =>
        tab === 'customer_activity' ? x.new_meetings + x.existing_meetings : x.channel_meetings;
      return activityRollup.entities.filter((e) => e.verticals.length > 0).map((e) => ({
        entityId: e.entity.id, entityName: e.entity.name,
        promised: pick(e.promised), actual: pick(e.actual),
        verticals: e.verticals.map((v) => ({
          verticalId: v.vertical.id, verticalName: v.vertical.name, hasPlan: v.plans.length > 0,
          promised: pick(v.promised), actual: pick(v.actual),
        })),
      }));
    }
    const key = tab === 'quotes' ? 'quote_total' : tab === 'purchase_orders' ? 'po_total'
      : tab === 'sales' ? 'sales_value' : 'collection_value';
    return rollup.entities.filter((e) => e.verticals.length > 0).map((e) => ({
      entityId: e.entity.id, entityName: e.entity.name,
      promised: promisedMetric(e.promised.total, key), actual: actualMetric(e.actual.total, key),
      verticals: e.verticals.map((v) => ({
        verticalId: v.vertical.id, verticalName: v.vertical.name, hasPlan: v.plans.length > 0,
        promised: promisedMetric(v.promised.total, key), actual: actualMetric(v.actual.total, key),
      })),
    }));
  }, [tab, rollup, activityRollup]);

  const drillCompany = useMemo(() => ({
    promised: drillLevels.reduce((s, e) => s + e.promised, 0),
    actual: drillLevels.reduce((s, e) => s + e.actual, 0),
  }), [drillLevels]);

  const sel = "px-2 py-[5px] rounded-md border border-border text-[11px] bg-card ";

  /**
   * Promised vs Actual on a sheet: the scope and basis it was taken under,
   * then the comparison table underneath — the same shape as the screen.
   *
   * Only the open tab's table can be built here, because each tab's rows are
   * derived from the tab itself. The basis and window are recorded alongside
   * so the numbers can never be read out of context.
   */
  const exportPages = useMemo(() => {
    const label = [...FUNCTIONS, ...ACTIVITY_TABS].find((t) => t.key === tab)?.label || 'Performance';
    const money = !isActivityTab(tab);
    return [{
      name: label,
      sections: [
        {
          title: 'Scope',
          meta: [
            ...scopeMeta,
            ['Measure', label],
            ['Basis', `${basis} Basis`],
            ['Window', `${fmtDate(from)} to ${fmtDate(to)}`],
            ['Figures', money ? 'Currency (INR)' : 'Counts'],
          ] as Array<[string, string | number]>,
        },
        {
          title: `${label} — Promised Vs Actual`,
          columns: [
            { key: 'metric', label: 'Metric' },
            { key: 'newPromised', label: 'New — Promised' },
            { key: 'newActual', label: 'New — Actual' },
            { key: 'existingPromised', label: 'Existing — Promised' },
            { key: 'existingActual', label: 'Existing — Actual' },
            { key: 'totalPromised', label: 'Total — Promised' },
            { key: 'totalActual', label: 'Total — Actual' },
            { key: 'variance', label: 'Variance' },
            { key: 'achievement', label: 'Achievement %' },
          ],
          rows: rows.map((r) => ({
            metric: r.label,
            newPromised: r.new.promised,
            newActual: r.new.actual,
            existingPromised: r.existing.promised,
            existingActual: r.existing.actual,
            totalPromised: r.total.promised,
            totalActual: r.total.actual,
            variance: r.total.actual - r.total.promised,
            achievement: r.total.promised
              ? Math.round((r.total.actual / r.total.promised) * 100) : 0,
          })),
        },
      ],
    }];
  }, [rows, tab, basis, from, to, scopeMeta]);

  return (
    <div className="page-column">
      <PageHeader
        title="Promised Vs Actual"
        purpose="Promised comes from Set Targets. Actual is read live from your operational modules — never typed in."
        exportPages={exportPages}
      />

      <HierarchyFilterBar showPeriod={false} />

      {/* ── Basis + the filter that basis needs ── */}
      <div className="card-bold px-3 py-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          {BASES.map((b) => (
            <button key={b} onClick={() => setBasis(b)}
              className={`px-3 py-1.5 rounded-md text-[11px] font-semibold border transition ${
                basis === b ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 border-gray-900 dark:border-white'
                  : 'border-border text-muted-foreground hover:border-gray-400'}`}>
              {b} Basis
            </button>
          ))}
          <label className="ml-auto inline-flex items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Year</span>
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className={sel}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </label>
        </div>

        <div className="mt-2 pt-2 border-t border-border/50 flex items-center gap-2 flex-wrap">
          {basis === 'Quarterly' && QUARTERS.map((q, i) => (
            <button key={q.label} onClick={() => setQuarter(i)}
              className={`px-3 py-1.5 rounded-md text-[10px] font-semibold border transition ${
                quarter === i ? 'bg-bss-red text-white border-bss-red' : 'border-border text-muted-foreground hover:border-bss-red/50'}`}>
              {q.label}
            </button>
          ))}

          {basis === 'Monthly' && (
            <label className="inline-flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Month</span>
              <Select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={sel}>
                {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </Select>
            </label>
          )}

          {basis === 'Weekly' && (<>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Start Date</span>
              <input type="date" value={weekStart} onChange={(e) => { setWeekStart(e.target.value); setWeekEnd(''); }} className={sel} />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">End Date</span>
              <Select value={weekEnd || weeks[0]?.end || ''} onChange={(e) => setWeekEnd(e.target.value)} className={sel}>
                {weeks.map((w) => <option key={w.end} value={w.end}>{w.label}</option>)}
              </Select>
            </label>
            <span className="text-[10px] text-bss-red font-semibold">{dmy(weekStart)}</span>
          </>)}

          {basis === 'Daily' && (<>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">From</span>
              <input type="date" value={dayFrom} onChange={(e) => setDayFrom(e.target.value)} className={sel} />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">To</span>
              <input type="date" value={dayTo} onChange={(e) => setDayTo(e.target.value)} className={sel} />
            </label>
          </>)}

          <span className="text-[10px] text-muted-foreground ml-auto">
            {dmy(from)} → {dmy(to)}
          </span>
        </div>
      </div>

      {!hasPlans && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 text-xs text-amber-700 dark:text-amber-400 mb-3">
          No targets exist yet — promised values will show as zero. Create them in Set Targets.
          A target set in any period covers every other period automatically.
        </div>
      )}

      {/* ── Function tabs — the selected one is marked by its own colour
             underneath, not by filling the whole button ── */}
      <div className="flex mb-4 flex-wrap items-center border-b border-ink-soft">
        {[...FUNCTIONS, 'divider' as const, ...ACTIVITY_TABS].map((f, i) => {
          if (f === 'divider') return <span key="div" className="w-px h-5 bg-border mx-2 self-center" />;
          const Icon = f.icon;
          const active = tab === f.key;
          return (
            <button key={f.key} onClick={() => setTab(f.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[12px] border-b-2 -mb-px transition-colors ${
                active ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground border-transparent hover:text-foreground'}`}
              style={active ? { borderBottomColor: f.color, color: f.color } : undefined}>
              <Icon className="w-3.5 h-3.5" /> {f.label}
            </button>
          );
        })}
      </div>

      {/* ── The performance table — the tab above already names it ── */}
      <div className="bg-card rounded-xl border border-ink-soft overflow-x-auto mb-2">
        <SegmentedTable rows={rows} onRowClick={(k) => setSidebar(k)} />
      </div>

      {tab === 'collection' && (
        <div className="flex gap-4 text-[10px] text-muted-foreground mb-2">
          <span>Collection % — New: <strong className="text-green-600">{collectionPercent(rollup.actual, 'new')}%</strong></span>
          <span>Existing: <strong className="text-green-600">{collectionPercent(rollup.actual, 'existing')}%</strong></span>
          <span>Total: <strong className="text-green-600">{collectionPercent(rollup.actual, 'total')}%</strong></span>
        </div>
      )}

      <p className="text-[10px] text-muted-foreground mb-2 flex items-center gap-1">
        <Info className="w-3 h-3" />
        Click any row to break it down period by period — the cumulative columns build up across those periods.
      </p>

      {/* Where the promised figures came from. Makes it obvious when a target
          has no growth set, which is why every period would read the same. */}
      {!isActivityTab(tab) && targets.length > 0 && (
        <details className="mb-4 rounded-lg border border-border bg-card">
          <summary className="px-3 py-2 text-[11px] font-semibold cursor-pointer select-none">
            How these promised figures were worked out
          </summary>
          <div className="px-3 pb-3 overflow-x-auto">
            <table className="w-full text-[10px]">
              <thead><tr className="text-muted-foreground">
                {['Vertical', 'Target Set For', 'Entered As', 'Grow %', 'This Window Is', 'Promised Here'].map((h) => (
                  <th key={h} className="text-left py-1 pr-4 font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {targets.map((t) => {
                  const f = rangeFactor(t, from, to);
                  const v = verticals.find((x) => x.id === t.vertical_id);
                  const promisedHere = promisedInRange(t, from, to);
                  return (
                    <tr key={t.id} className="border-t border-border/40">
                      <td className="py-1 pr-4 font-semibold whitespace-nowrap">{v?.name || '— unknown vertical —'}</td>
                      <td className="py-1 pr-4 whitespace-nowrap">{dmy(t.start_date)}</td>
                      <td className="py-1 pr-4 whitespace-nowrap">{t.period}</td>
                      <td className={`py-1 pr-4 whitespace-nowrap ${!t.grow_pct ? 'text-amber-600 font-semibold' : ''}`}>
                        {t.grow_pct ? `${t.grow_pct}%` : 'not set'}
                      </td>
                      <td className="py-1 pr-4 whitespace-nowrap">{f.toFixed(2).replace(/\.00$/, '')}× that period</td>
                      <td className="py-1 pr-4 whitespace-nowrap font-bold">{fmtCur(promisedHere.total.collection_value)} collection</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {targets.every((t) => !t.grow_pct) && (
              <p className="text-[10px] text-amber-600 mt-2">
                No target has a Grow % set, so every period of the same length reads the same number.
                Set one in Set Targets → Sales Totality to make months and quarters differ.
              </p>
            )}
          </div>
        </details>
      )}

      {/* ── Hierarchy drill-down ── */}
      <h2 className="text-sm font-bold mb-2">
        Drill Down — {activeTab.label}
        {isActivityTab(tab) && <span className="font-normal text-muted-foreground"> · meetings</span>}
      </h2>
      <div className="card-bold overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="bg-muted/30">
            {['Level', 'Promised', 'Actual', 'Variance', 'Achievement'].map((h, i) => (
              <th key={h} className={`px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border whitespace-nowrap ${i === 0 ? 'text-left' : 'text-right'}`}>{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {drillLevels.length === 0 && (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                Nothing in scope. Clear the filter or add verticals to this entity.
              </td></tr>
            )}
            {drillLevels.map((e) => {
              const open = expanded[e.entityId] ?? true;
              return (
                <Fragment key={e.entityId}>
                  <tr className="bg-muted/40 cursor-pointer hover:bg-muted/60"
                    onClick={() => setExpanded((x) => ({ ...x, [e.entityId]: !open }))}>
                    <td className="px-3 py-2 font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                        <Building2 className="w-3 h-3 text-bss-red" />{e.entityName}
                        <span className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground">Entity Total · Auto</span>
                      </span>
                    </td>
                    <LevelCells promised={e.promised} actual={e.actual} currency={drillIsCurrency} bold />
                  </tr>
                  {open && e.verticals.map((v) => (
                    <tr key={v.verticalId} className="hover:bg-muted/20">
                      <td className="px-3 py-2 pl-10">
                        <span className="inline-flex items-center gap-1.5">
                          <Layers className="w-3 h-3 text-purple-500" />{v.verticalName}
                          {!v.hasPlan && <span className="text-[9px] text-muted-foreground">No Target</span>}
                        </span>
                      </td>
                      <LevelCells promised={v.promised} actual={v.actual} currency={drillIsCurrency} />
                    </tr>
                  ))}
                </Fragment>
              );
            })}
            {drillLevels.length > 0 && (
              <tr className="bg-gray-900 text-white font-bold">
                <td className="px-3 py-2 text-white">COMPANY TOTAL</td>
                <LevelCells promised={drillCompany.promised} actual={drillCompany.actual} currency={drillIsCurrency} dark bold />
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {sidebar && (
        <MetricSidebar
          metricKey={sidebar}
          label={rows.find((r) => r.key === sidebar)?.label || sidebar}
          currency={!!rows.find((r) => r.key === sidebar)?.currency}
          basis={basis}
          from={from}
          to={to}
          isActivity={isActivityTab(tab)}
          onClose={() => setSidebar(null)}
          measure={(s, e) => {
            if (isActivityTab(tab)) {
              const roll = activityFor(s, e);
              const find = (list: ActivityComparison[]) => list.find((r) => r.label === sidebar);
              if (tab === 'channel_activity') {
                const r = find(channelRows(roll.promised, roll.actual));
                const zero = { promised: 0, actual: 0 };
                return { new: zero, existing: zero, total: { promised: r?.promised || 0, actual: r?.actual || 0 } };
              }
              const n = find(newCustomerRows(roll.promised, roll.actual));
              const ex = find(existingCustomerRows(roll.promised, roll.actual));
              return {
                new: { promised: n?.promised || 0, actual: n?.actual || 0 },
                existing: { promised: ex?.promised || 0, actual: ex?.actual || 0 },
                total: { promised: (n?.promised || 0) + (ex?.promised || 0), actual: (n?.actual || 0) + (ex?.actual || 0) },
              };
            }
            const roll = rollupFor(s, e);
            const m = METRICS[tab].find((x) => x.key === sidebar);
            const seg = (g: 'new' | 'existing' | 'total') => ({
              promised: m?.inverse ? 0 : promisedMetric(roll.promised[g], sidebar),
              actual: actualMetric(roll.actual[g], sidebar),
            });
            return { new: seg('new'), existing: seg('existing'), total: seg('total') };
          }}
        />
      )}
    </div>
  );
}

/** Promised / Actual / Variance / Achievement for one hierarchy level. */
function LevelCells({ promised: p, actual: a, currency, dark, bold }: {
  promised: number; actual: number; currency: boolean; dark?: boolean; bold?: boolean;
}) {
  const variance = a - p;
  const achievement = p > 0 ? Math.round((a / p) * 100) : (a > 0 ? 100 : 0);
  const f = (n: number) => currency ? fmtCur(n) : String(n);
  const good = variance >= 0;
  const cell = `px-3 py-2 text-right ${bold ? 'font-bold' : ''} ${dark ? 'text-white' : ''}`;
  return (
    <>
      <td className={cell}>{f(p)}</td>
      <td className={`${cell} font-bold`}>{f(a)}</td>
      <td className={`px-3 py-2 text-right font-bold ${dark ? (good ? 'text-green-400' : 'text-red-400') : (good ? 'text-green-600' : 'text-bss-red')}`}>
        {variance < 0 ? `(${f(Math.abs(variance))})` : f(variance)}
      </td>
      <td className={`px-3 py-2 text-right ${dark ? 'text-white' : ''}`}>
        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
          dark ? 'bg-white/15'
            : achievement >= 100 ? 'bg-green-50 dark:bg-green-950/30 text-green-600'
              : achievement >= 70 ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-600'
                : 'bg-red-50 dark:bg-red-950/30 text-bss-red'}`}>
          {achievement}%
        </span>
      </td>
    </>
  );
}

interface Measured { new: { promised: number; actual: number }; existing: { promised: number; actual: number }; total: { promised: number; actual: number } }

/**
 * Full-length drill-down. The window is split by the basis being viewed:
 * a quarter into its months, a month into its weeks, a week into its days,
 * and a daily range into each day.
 */
function MetricSidebar({ metricKey, label, currency, basis, from, to, isActivity, onClose, measure }: {
  metricKey: string; label: string; currency: boolean; basis: Basis;
  from: string; to: string; isActivity: boolean;
  onClose: () => void;
  measure: (from: string, to: string) => Measured;
}) {
  const segments = useMemo(() => splitWindow(from, to, basis), [from, to, basis]);

  const rows: SegmentedRow[] = useMemo(() => {
    let cn = { p: 0, a: 0 }, ce = { p: 0, a: 0 }, ct = { p: 0, a: 0 };
    return segments.map((seg) => {
      const m = measure(seg.start, seg.end);
      cn = { p: cn.p + m.new.promised, a: cn.a + m.new.actual };
      ce = { p: ce.p + m.existing.promised, a: ce.a + m.existing.actual };
      ct = { p: ct.p + m.total.promised, a: ct.a + m.total.actual };
      return {
        key: seg.start, label: seg.label, currency,
        new: { promised: m.new.promised, actual: m.new.actual, cumPromised: cn.p, cumActual: cn.a },
        existing: { promised: m.existing.promised, actual: m.existing.actual, cumPromised: ce.p, cumActual: ce.a },
        total: { promised: m.total.promised, actual: m.total.actual, cumPromised: ct.p, cumActual: ct.a },
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segments, metricKey, currency]);

  const firstCol = basis === 'Quarterly' ? 'Month' : basis === 'Monthly' ? 'Week' : 'Date';

  return (
    <div className="fixed inset-0 bg-card z-[1200] flex flex-col">
      <div className="flex justify-between items-center px-4 py-2.5 border-b border-border bg-gray-900 flex-shrink-0">
        <div>
          <div className="text-sm font-bold text-white">{label}</div>
          <div className="text-[10px] text-gray-400">
            {dmy(from)} → {dmy(to)} · {basis} basis, broken down by {firstCol.toLowerCase()}
            {isActivity ? ' · activity counts' : ''}
          </div>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
      </div>

      <div className="flex-1 overflow-auto p-3">
        <div className="border border-border rounded-lg overflow-x-auto">
          <SegmentedTable rows={rows} firstColLabel={firstCol} compact />
        </div>
        <p className="text-[10px] text-muted-foreground mt-3 flex items-start gap-1">
          <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
          Each {firstCol.toLowerCase()} takes its share of the target automatically, whatever period the target was set in.
          Cumulative columns add up down the list.
        </p>
      </div>
    </div>
  );
}

/** Split the viewed window into the rows the sidebar lists. */
function splitWindow(from: string, to: string, basis: Basis) {
  const out: Array<{ label: string; start: string; end: string }> = [];
  const end = parseISO(to);
  let cur = parseISO(from);

  for (let guard = 0; guard < 400 && cur <= end; guard++) {
    let segEnd: Date;
    let label: string;

    if (basis === 'Quarterly') {
      segEnd = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
      label = `${MONTHS[cur.getMonth()]} ${cur.getFullYear()}`;
    } else if (basis === 'Monthly') {
      segEnd = new Date(cur); segEnd.setDate(segEnd.getDate() + 6);
      if (segEnd > end) segEnd = new Date(end);
      label = `${dmy(isoOf(cur))} → ${dmy(isoOf(segEnd))}`;
    } else {
      // Weekly and Daily both list individual days.
      segEnd = new Date(cur);
      label = dmyDay(isoOf(cur));
    }
    if (segEnd > end) segEnd = new Date(end);

    out.push({ label, start: isoOf(cur), end: isoOf(segEnd) });
    cur = new Date(segEnd);
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}
