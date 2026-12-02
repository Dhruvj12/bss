import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { useHierarchyFilter } from '@/hooks/useHierarchyFilter';
import { HierarchyFilterBar } from '@/components/shared/HierarchyFilterBar';
import { useScopeMeta } from '@/hooks/useScopeMeta';
import { PageHeader, Card, EmptyState } from '@/components/shared/Page';
import { applyScopeToLeads } from '@/services/hierarchy';
import { buildRollup, promisedMetric, actualMetric } from '@/services/targetEngine';
import { fmtCurShort, sum } from '@/utils';
import { CRM_STAGES, STAGE_COLORS } from '@/types';
import { TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';

/**
 * The Dashboard answers exactly one question: how is my business performing?
 *
 * Operational work — today's meetings, calls, reminders — lives in the modules
 * that own it. What stays here is performance: the money, what we promised
 * against what we did, where deals sit, what is owed, and what sells.
 */

function fmtCrLk(n: number) {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(0)} K`;
  return `₹${Math.round(n)}`;
}

function fmtDateShort(d: string) {
  if (!d) return '';
  const dt = new Date(d);
  return `${String(dt.getDate()).padStart(2, '0')}-${dt.toLocaleString('en-US', { month: 'short' })}-${dt.getFullYear()}`;
}

/**
 * A movement, against the span before this one. `title` names that span, so
 * hovering answers "compared with what?" without the tile having to spell it
 * out five times over.
 */
function Delta({ pct, inverse, title }: { pct: number; inverse?: boolean; title?: string }) {
  if (pct === 0) return <span className="text-[11px] text-muted-foreground" title={title}>No Change</span>;
  const good = inverse ? pct < 0 : pct > 0;
  const Icon = pct > 0 ? TrendingUp : TrendingDown;
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-0.5 text-[11px] font-medium ${good ? 'text-green-600 dark:text-green-400' : 'text-bss-red'}`}
    >
      <Icon className="w-3 h-3" />
      {pct > 0 ? '+' : ''}{pct}%
    </span>
  );
}

/**
 * The window every "change" figure is measured against.
 *
 * Whatever the period filter is set to, the comparison is the span of equal
 * length ending the moment before it starts. Last 30 Days is measured against
 * the 30 days before that; a quarter against the quarter before it; a custom
 * 12th to 19th against the 4th to the 11th. The question a percentage on this
 * screen answers is always the same one — "compared with the run-up to this"
 * — so the answer does not change shape depending on which preset is chosen.
 *
 * With no period set there is no "before", so nothing is claimed.
 */
export function precedingSpan(startDate: string, endDate: string): { start: number; end: number } | null {
  if (!startDate || !endDate) return null;
  const s = new Date(startDate + 'T00:00:00').getTime();
  const e = new Date(endDate + 'T23:59:59').getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return null;
  const span = e - s;
  return { start: s - span - 1000, end: s - 1000 };
}

/** How long the selected period is, in whole days, for the label. */
function spanDays(startDate: string, endDate: string): number {
  const w = precedingSpan(startDate, endDate);
  if (!w) return 0;
  return Math.max(1, Math.round((w.end - w.start) / 864e5));
}

function fyStart(d: Date) {
  const m = d.getMonth();
  const y = m >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return new Date(y, 3, 1);
}
function fyEnd(d: Date) {
  const s = fyStart(d);
  return new Date(s.getFullYear() + 1, 2, 31, 23, 59, 59);
}
function isoOf(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const store = useDataStore();
  const { leads, products, targets } = store;
  useEffect(() => { setActiveModule('dashboard'); }, [setActiveModule]);

  // Company View → Entity → Vertical → Salesperson → Period
  const scope = useHierarchyFilter();
  const { startDate, endDate } = scope;

  const filteredLeads = useMemo(
    () => applyScopeToLeads(leads, scope, store.products || [], store.verticals || []),
    [leads, scope.entityId, scope.verticalId, scope.salespersonId, store.products, store.verticals],
  );

  const customActive = !!startDate && !!endDate;
  const inRange = (d?: string) => {
    if (!customActive || !d) return true;
    return d >= startDate && d <= endDate;
  };

  /**
   * What the change figures are measured against: the equal span immediately
   * before whatever the period filter is showing.
   */
  const prevSpan = useMemo(() => precedingSpan(startDate, endDate), [startDate, endDate]);
  /** Whether a percentage can honestly be shown at all. */
  const comparable = !!prevSpan;
  const compareLabel = comparable
    ? `Vs Previous ${spanDays(startDate, endDate)} Days`
    : 'Set A Period To Compare';

  // ─── Money ────────────────────────────────────────────────
  const tCollection = useMemo(() => sum(filteredLeads, (l) => sum((l.payments || []).filter((p: any) => inRange(p.payment_date || p.date)), (p) => p.amount)), [filteredLeads, customActive, startDate, endDate]);
  const tSales = useMemo(() => sum(filteredLeads.filter((l) => l.sales_order && inRange(l.sales_order.date)), (l) => l.sales_order!.value || 0), [filteredLeads, customActive, startDate, endDate]);
  const tPO = useMemo(() => sum(filteredLeads.filter((l) => l.purchase_order && inRange(l.purchase_order.date)), (l) => l.purchase_order!.value || 0), [filteredLeads, customActive, startDate, endDate]);
  const tQuoteSent = useMemo(() => sum(filteredLeads, (l) => sum((l.quotations || []).filter((q) => inRange(q.date)), (q) => q.total || 0)), [filteredLeads, customActive, startDate, endDate]);
  const tOutstanding = useMemo(() => sum(filteredLeads.filter((l) => l.purchase_order), (l) => {
    const paid = sum(l.payments || [], (p) => p.amount);
    return Math.max(0, (l.purchase_order!.value || 0) - paid);
  }), [filteredLeads]);
  const tOverdue = useMemo(() => sum(filteredLeads.filter((l) => l.purchase_order), (l) => {
    const paid = sum(l.payments || [], (p) => p.amount);
    const bal = Math.max(0, (l.purchase_order!.value || 0) - paid);
    const days = Math.floor((Date.now() - new Date(l.purchase_order!.date).getTime()) / 864e5);
    return bal > 0 && days > 30 ? bal : 0;
  }), [filteredLeads]);

  // ─── Comparison window ────────────────────────────────────
  const prevRange = prevSpan ?? { start: 0, end: -1 };

  const inPrev = (d?: string) => {
    if (!d || !comparable) return false;
    const t = new Date(d).getTime();
    return t >= prevRange.start && t <= prevRange.end;
  };

  const prevCollection = useMemo(() => sum(filteredLeads, (l) => sum((l.payments || []).filter((p: any) => inPrev(p.payment_date || p.date)), (p) => p.amount)), [filteredLeads, prevRange]);
  const prevSales = useMemo(() => sum(filteredLeads.filter((l) => l.sales_order && inPrev(l.sales_order.date)), (l) => l.sales_order!.value || 0), [filteredLeads, prevRange]);
  const prevPO = useMemo(() => sum(filteredLeads.filter((l) => l.purchase_order && inPrev(l.purchase_order.date)), (l) => l.purchase_order!.value || 0), [filteredLeads, prevRange]);
  const prevQuote = useMemo(() => sum(filteredLeads, (l) => sum((l.quotations || []).filter((q) => inPrev(q.date)), (q) => q.total || 0)), [filteredLeads, prevRange]);
  const prevOutstanding = useMemo(() => sum(filteredLeads.filter((l) => l.purchase_order && new Date(l.purchase_order.date).getTime() <= prevRange.end), (l) => {
    const paid = sum((l.payments || []).filter((p: any) => new Date(p.payment_received_date || p.date || p.created_at).getTime() <= prevRange.end), (p) => p.amount);
    return Math.max(0, (l.purchase_order!.value || 0) - paid);
  }), [filteredLeads, prevRange]);
  const prevOverdue = useMemo(() => sum(filteredLeads.filter((l) => l.purchase_order && new Date(l.purchase_order.date).getTime() <= prevRange.end), (l) => {
    const paid = sum((l.payments || []).filter((p: any) => new Date(p.payment_received_date || p.date || p.created_at).getTime() <= prevRange.end), (p) => p.amount);
    const bal = Math.max(0, (l.purchase_order!.value || 0) - paid);
    const days = Math.floor((prevRange.end - new Date(l.purchase_order!.date).getTime()) / 864e5);
    return bal > 0 && days > 30 ? bal : 0;
  }), [filteredLeads, prevRange]);

  const delta = (cur: number, prev: number) => prev > 0 ? Math.round(((cur - prev) / prev) * 100) : (cur > 0 ? 100 : 0);

  // ─── Promised vs Actual (same engine as the Performance module) ──
  const pvaWindow = useMemo(() => {
    if (customActive) return { from: startDate, to: endDate };
    const now = new Date();
    return {
      from: isoOf(new Date(now.getFullYear(), now.getMonth(), 1)),
      to: isoOf(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    };
  }, [customActive, startDate, endDate]);

  const rollup = useMemo(() => buildRollup({
    entities: store.entities || [],
    verticals: store.verticals || [],
    products: store.products || [],
    paymentTerms: store.paymentTerms || [],
    leads: scope.salespersonId ? leads.filter((l) => l.salesperson_id === scope.salespersonId) : leads,
    plans: targets || [],
    from: pvaWindow.from,
    to: pvaWindow.to,
    entityId: scope.entityId || undefined,
    verticalId: scope.verticalId || undefined,
  }), [store.entities, store.verticals, store.products, store.paymentTerms, leads, targets, pvaWindow, scope.entityId, scope.verticalId, scope.salespersonId]);

  const promisedRows = useMemo(() => ([
    { label: 'Quotes', key: 'quote_total' },
    { label: 'Purchase Orders', key: 'po_total' },
    { label: 'Sales', key: 'sales_value' },
    { label: 'Collection', key: 'collection_value' },
  ].map((r) => {
    const promised = promisedMetric(rollup.promised.total, r.key);
    const actual = actualMetric(rollup.actual.total, r.key);
    return {
      ...r,
      promised,
      actual,
      pct: promised > 0 ? Math.round((actual / promised) * 100) : null,
    };
  })), [rollup]);

  const hasPlans = (targets || []).length > 0;

  // ─── Business insights ────────────────────────────────────
  const wonLeads = filteredLeads.filter((l) => l.stage === 'Order' || l.stage === 'Collection');
  const lostLeads = filteredLeads.filter((l) => (l.resolution_code || '').toLowerCase().includes('lost'));
  const winRate = (wonLeads.length + lostLeads.length) > 0
    ? Math.round((wonLeads.length / (wonLeads.length + lostLeads.length)) * 100) : 0;
  const convertedLeads = filteredLeads.filter((l) => l.stage !== 'Lead');
  const conversionPct = filteredLeads.length > 0 ? Math.round((convertedLeads.length / filteredLeads.length) * 100) : 0;
  const avgDealSize = wonLeads.length > 0 ? Math.round(sum(wonLeads, (l) => l.purchase_order?.value || 0) / wonLeads.length) : 0;

  const orgDealCount = useMemo(() => {
    const m = new Map<string, number>();
    filteredLeads.forEach((l) => m.set(l.organization, (m.get(l.organization) || 0) + 1));
    return m;
  }, [filteredLeads]);
  const orgsList = Array.from(orgDealCount.entries());
  const newCustomers = orgsList.filter(([, c]) => c === 1).length;
  const existingCustomers = orgsList.filter(([, c]) => c > 1).length;

  const avgCollectionDays = useMemo(() => {
    const times: number[] = [];
    filteredLeads.forEach((l) => {
      if (l.purchase_order && l.payments && l.payments.length > 0) {
        const poDate = new Date(l.purchase_order.date).getTime();
        const lastPay = Math.max(...l.payments.map((p: any) => new Date(p.payment_date || p.date || p.created_at || l.purchase_order!.date).getTime()));
        const days = Math.round((lastPay - poDate) / 864e5);
        if (days >= 0 && days < 365) times.push(days);
      }
    });
    return times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  }, [filteredLeads]);

  // ─── Product performance ──────────────────────────────────
  const topProducts = useMemo(() => {
    const map: Record<string, { name: string; rev: number; count: number }> = {};
    filteredLeads.forEach((l) => {
      const val = l.purchase_order?.value || 0;
      (l.product_ids || []).forEach((pid) => {
        const prd = products.find((p) => p.id === pid);
        if (!prd) return;
        if (!map[pid]) map[pid] = { name: prd.name, rev: 0, count: 0 };
        map[pid].rev += val / Math.max(1, l.product_ids.length);
        map[pid].count += 1;
      });
    });
    return Object.values(map).sort((a, b) => b.rev - a.rev).slice(0, 5);
  }, [filteredLeads, products]);

  const scopeMeta = useScopeMeta();

  // ─── Funnel ───────────────────────────────────────────────
  const stageData = CRM_STAGES.map((s) => {
    const sl = filteredLeads.filter((l) => l.stage === s);
    return { stage: s, count: sl.length, val: sum(sl.flatMap((l) => l.quotations || []), (q) => q.total || 0) };
  });
  const maxStageVal = Math.max(...stageData.map((s) => s.val), 1);

  /** Deals that were completed inside the window being looked at. */
  const completedDeals = useMemo(
    () => filteredLeads.filter((l) => l.deal_completed
      && inRange((l.deal_completed_at || '').slice(0, 10))).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredLeads, customActive, startDate, endDate],
  );

  const kpis = [
    { label: 'Quotes Sent', value: tQuoteSent, delta: delta(tQuoteSent, prevQuote), path: '/quotations' },
    { label: 'PO Received', value: tPO, delta: delta(tPO, prevPO), path: '/purchase-orders' },
    { label: 'Sales', value: tSales, delta: delta(tSales, prevSales), path: '/sales-orders' },
    { label: 'Collection', value: tCollection, delta: delta(tCollection, prevCollection), path: '/collection' },
  ];

  /**
   * The Dashboard, laid out on a sheet the way it reads on screen: the scope
   * it was taken under, then the scorecards, then the funnel, then the money.
   * A chart is a picture of numbers — so the numbers behind it travel, and
   * the reader can redraw it or check it.
   */
  const exportPages = useMemo(() => [{
    name: 'Dashboard',
    sections: [
      { title: 'Scope', meta: scopeMeta },
      {
        title: 'Scorecards',
        columns: [
          { key: 'measure', label: 'Measure' },
          { key: 'value', label: 'Value' },
          { key: 'change', label: 'Change Vs Preceding Span' },
        ],
        rows: [
          ...kpis.map((k) => ({
            measure: k.label,
            value: k.value,
            change: comparable && k.delta != null ? `${k.delta}%` : '',
          })),
          { measure: 'Completed Deals', value: completedDeals, change: '' },
        ],
      },
      {
        title: 'Sales Funnel',
        columns: [
          { key: 'stage', label: 'Stage' },
          { key: 'count', label: 'Leads' },
          { key: 'value', label: 'Quoted Value' },
        ],
        rows: stageData.map((x) => ({ stage: x.stage, count: x.count, value: x.val })),
      },
      {
        title: 'Collections & Outstanding',
        meta: [
          ['Outstanding', tOutstanding],
          ['Overdue Over 30 Days', tOverdue],
          ['Average Days To Collect', avgCollectionDays ?? ''],
        ] as Array<[string, string | number]>,
      },
    ],
  }], [scopeMeta, kpis, completedDeals, stageData, tOutstanding, tOverdue, avgCollectionDays, customActive]);

  return (
    <div className="page-column space-y-5">
      <PageHeader
        exportPages={exportPages}
        title="Business Performance"
        purpose={customActive
          ? `${fmtDateShort(startDate)} → ${fmtDateShort(endDate)}`
          : new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
      />

      <HierarchyFilterBar />

      {/* ── Performance KPIs ── */}
      <Card>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-y-5 gap-x-4">
          {kpis.map((k) => (
            <button key={k.label} onClick={() => navigate(k.path)} className="text-left group">
              <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">{k.label}</div>
              <div className="text-[24px] font-bold leading-tight mt-1 tabular-nums group-hover:text-bss-red transition-colors">
                {fmtCrLk(k.value)}
              </div>
              <div className="mt-0.5">
                {comparable
                  ? <Delta pct={k.delta} title={compareLabel} />
                  : <span className="text-[11px] text-muted-foreground">{compareLabel}</span>}
              </div>
            </button>
          ))}

          {/* Finished business, counted rather than valued — the number of
              deals that actually closed is a different question from how
              much money moved. */}
          <button onClick={() => navigate('/done-deals')} className="text-left group">
            <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">
              Completed Deals
            </div>
            <div className="text-[24px] font-bold leading-tight mt-1 tabular-nums text-green-600 dark:text-green-400 group-hover:opacity-80 transition-opacity">
              {completedDeals}
            </div>
            <div className="mt-0.5">
              <span className="text-[11px] text-muted-foreground">Paid In Full</span>
            </div>
          </button>
        </div>
      </Card>

      {/* ── Promised vs Actual ── */}
      <Card
        title="Promised Vs Actual"
        subtitle={customActive
          ? `${fmtDateShort(pvaWindow.from)} → ${fmtDateShort(pvaWindow.to)}`
          : 'This month · actuals are read live from your operational modules'}
        action={
          <button onClick={() => navigate('/performance')} className="inline-flex items-center gap-1 text-[11px] font-medium text-bss-red hover:underline">
            Open Builder <ArrowRight className="w-3 h-3" />
          </button>
        }
      >
        {!hasPlans ? (
          <EmptyState
            title="No Targets Set Yet"
            hint="Set what you promise, and the actuals will appear against it automatically."
            action={
              <button onClick={() => navigate('/targets')} className="px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors">
                Set Targets
              </button>
            }
          />
        ) : (
          <div className="space-y-3.5">
            {promisedRows.map((r) => {
              const pct = r.pct ?? 0;
              const met = pct >= 100;
              return (
                <button key={r.key} onClick={() => navigate('/performance')} className="block w-full text-left group">
                  <div className="flex items-baseline justify-between gap-3 mb-1.5">
                    <span className="text-[12px] font-medium">{r.label}</span>
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">
                      {fmtCurShort(r.actual)}
                      <span className="mx-1 opacity-50">of</span>
                      {r.promised > 0 ? fmtCurShort(r.promised) : '—'}
                      {r.pct !== null && (
                        <span className={`ml-2 font-semibold ${met ? 'text-green-600 dark:text-green-400' : 'text-foreground'}`}>
                          {r.pct}%
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${met ? 'bg-green-500' : 'bg-bss-red'}`}
                      style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* ── Sales Funnel ── */}
        <Card
          title="Sales Funnel"
          subtitle="Where every open deal sits"
          action={
            <button onClick={() => navigate('/crm')} className="inline-flex items-center gap-1 text-[11px] font-medium text-bss-red hover:underline">
              Pipeline <ArrowRight className="w-3 h-3" />
            </button>
          }
        >
          <div className="space-y-3">
            {stageData.map((s) => (
              <button key={s.stage} onClick={() => navigate('/crm')} className="block w-full text-left group">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[12px] font-medium">{s.stage}</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {s.count} · {fmtCurShort(s.val)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(2, (s.val / maxStageVal) * 100)}%`,
                      background: STAGE_COLORS[s.stage],
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* ── Collections & Outstanding ── */}
        <Card
          title="Collections & Outstanding"
          subtitle="What is owed, and how fast it arrives"
          action={
            <button onClick={() => navigate('/outstanding')} className="inline-flex items-center gap-1 text-[11px] font-medium text-bss-red hover:underline">
              Details <ArrowRight className="w-3 h-3" />
            </button>
          }
        >
          <div className="grid grid-cols-2 gap-y-5 gap-x-4">
            <div>
              <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Outstanding</div>
              <div className="text-[20px] font-bold leading-tight mt-1 tabular-nums">{fmtCrLk(tOutstanding)}</div>
              {comparable && <div className="mt-0.5"><Delta pct={delta(tOutstanding, prevOutstanding)} inverse title={compareLabel} /></div>}
            </div>
            <div>
              <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Overdue &gt; 30 Days</div>
              <div className="text-[20px] font-bold leading-tight mt-1 tabular-nums text-bss-red">{fmtCrLk(tOverdue)}</div>
              {comparable && <div className="mt-0.5"><Delta pct={delta(tOverdue, prevOverdue)} inverse title={compareLabel} /></div>}
            </div>
            <div>
              <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Collected Of PO</div>
              <div className="text-[20px] font-bold leading-tight mt-1 tabular-nums">
                {tPO > 0 ? `${Math.round((tCollection / tPO) * 100)}%` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Avg Days To Collect</div>
              <div className="text-[20px] font-bold leading-tight mt-1 tabular-nums">
                {avgCollectionDays != null ? `${avgCollectionDays}` : '—'}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* How the pipeline converts, and what sells. Part of the picture
          rather than an appendix to it, so it is simply on the page. */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        {/* ── Business Insights ── */}
        <Card title="Business Insights" subtitle="How well the pipeline converts">
          <dl className="divide-y divide-gray-100 dark:divide-gray-800/60">
            {[
              { label: 'Win Rate', value: `${winRate}%`, sub: `${wonLeads.length} won · ${lostLeads.length} lost` },
              { label: 'Conversion', value: `${conversionPct}%`, sub: `${convertedLeads.length} of ${filteredLeads.length} leads past first contact` },
              { label: 'Average Deal Size', value: fmtCurShort(avgDealSize), sub: 'per purchase order' },
              { label: 'Customers', value: `${newCustomers} new · ${existingCustomers} repeat`, sub: 'organisations in scope' },
            ].map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div>
                  <dt className="text-[12px] font-medium">{row.label}</dt>
                  <dd className="text-[10.5px] text-muted-foreground mt-0.5">{row.sub}</dd>
                </div>
                <span className="text-[14px] font-semibold tabular-nums flex-shrink-0">{row.value}</span>
              </div>
            ))}
          </dl>
        </Card>

        {/* ── Product Performance ── */}
        <Card
          title="Product Performance"
          subtitle="By revenue won"
          action={
            <button onClick={() => navigate('/products')} className="inline-flex items-center gap-1 text-[11px] font-medium text-bss-red hover:underline">
              All Products <ArrowRight className="w-3 h-3" />
            </button>
          }
        >
          {topProducts.length === 0 ? (
            <EmptyState title="No Product Sales Yet" hint="Products appear here once a purchase order is recorded against them." />
          ) : (
            <div className="space-y-3">
              {topProducts.map((p) => (
                <div key={p.name}>
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <span className="text-[12px] font-medium truncate">{p.name}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums flex-shrink-0">
                      {fmtCurShort(p.rev)} · {p.count} order{p.count !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gray-400 dark:bg-gray-600"
                      style={{ width: `${Math.max(2, Math.round((p.rev / (topProducts[0]?.rev || 1)) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
