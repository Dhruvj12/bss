import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader, Card, EmptyState, Stat, controlClass } from '@/components/shared/Page';
import { fmtCur, fmtDate, sum } from '@/utils';
import { CRM_STAGES } from '@/types';
import { Search, ChevronRight, Plus, CheckCircle } from 'lucide-react';

const AI = CRM_STAGES.indexOf('Approach');

// Consider a deal "fully paid" if payments sum >= PO value, or resolution is Full Payment Received
function isFullyPaid(l: any): boolean {
  const resCode = (l.resolution_code || '').toLowerCase();
  if (resCode.includes('full payment received')) return true;
  if (!l.purchase_order) return false;
  const paid = sum(l.payments || [], (p: any) => p.amount);
  return paid >= (l.purchase_order.value || 0) && (l.purchase_order.value || 0) > 0;
}

export function CustomersPage() {
  const navigate = useNavigate();
  const { setActiveModule, setModalOpen } = useAppStore();
  const store = useDataStore();
  const { leads, salespersons, resolutions, updateLead, addActivity } = store;
  useEffect(() => { setActiveModule('customers'); }, [setActiveModule]);
  const [search, setSearch] = useState('');
  const [expandedOrg, setExpandedOrg] = useState<string | null>(null);

  // All approach+ leads are customers by definition
  const customers = useMemo(() => leads.filter((l) => CRM_STAGES.indexOf(l.stage) >= AI), [leads]);

  // Auto-mark leads as Full Payment Received when payments == PO value
  useEffect(() => {
    customers.forEach((l: any) => {
      if (!l.purchase_order) return;
      const paid = sum(l.payments || [], (p: any) => p.amount);
      const done = paid >= (l.purchase_order.value || 0) && (l.purchase_order.value || 0) > 0;
      const currentRes = (l.resolution_code || '').toLowerCase();
      if (done && !currentRes.includes('full payment received')) {
        const fullPaymentRes = resolutions.find((r) => r.stage === 'Collection' && r.name === 'Full Payment Received');
        if (fullPaymentRes) {
          updateLead(l.id, { resolution_id: fullPaymentRes.id, resolution_code: fullPaymentRes.code });
          addActivity({ id: crypto.randomUUID?.() || String(Date.now()), lead_id: l.id, entity_type: 'lead', entity_id: l.id, activity_type: 'payment_received', description: '💚 Auto-marked Full Payment Received (100% collected)', created_by: '', created_at: new Date().toISOString() });
        }
      }
    });
  }, [customers, resolutions, updateLead, addActivity]);

  const grouped = useMemo(() => {
    const m = new Map<string, typeof customers>();
    customers.forEach((l) => { if (!m.has(l.organization)) m.set(l.organization, []); m.get(l.organization)!.push(l); });
    return Array.from(m.entries()).map(([org, deals]) => ({
      org, deals: deals.sort((a, b) => a.created_at.localeCompare(b.created_at)),
      totalValue: sum(deals, (d) => d.purchase_order?.value || 0),
      totalCollected: sum(deals, (d) => sum(d.payments || [], (p: any) => p.amount)),
      dealCount: deals.length,
      allPaid: deals.every(isFullyPaid),
      anyPaid: deals.some(isFullyPaid),
      sp: salespersons.find((s) => s.id === deals[0]?.salesperson_id)?.name?.split(' ')[0] || '',
    }));
  }, [customers, salespersons]);

  const filtered = grouped.filter((g) => !search || g.org.toLowerCase().includes(search.toLowerCase()));

  function handleRecordInteraction(org: string) {
    // Set the customer context so ApproachModal skips the "select customer" step
    (window as any).__approachPreselectOrg = org;
    setModalOpen('approach');
  }

  const exportPages = useMemo(() => [{
    name: 'Customers',
    sections: [
      { title: 'Filters', meta: [
        ['Search', search || 'None'], ['Exported', new Date().toLocaleString('en-IN')],
      ] as Array<[string, string | number]> },
      {
        title: 'Customers',
        columns: [
          { key: 'organisation', label: 'Organisation' },
          { key: 'deals', label: 'Deals' },
          { key: 'value', label: 'Order Value' },
          { key: 'collected', label: 'Collected' },
          { key: 'salesperson', label: 'Salesperson' },
          { key: 'status', label: 'Status' },
        ],
        rows: filtered.map((g: any) => ({
          organisation: g.org, deals: g.dealCount, value: g.totalValue,
          collected: g.totalCollected, salesperson: g.sp,
          status: g.allPaid ? 'All Deals Completed' : g.anyPaid ? 'Partly Completed' : 'Open',
        })),
      },
      {
        title: 'Every Deal',
        columns: [
          { key: 'organisation', label: 'Organisation' },
          { key: 'deal', label: 'Deal' },
          { key: 'stage', label: 'Stage' },
          { key: 'value', label: 'Order Value' },
          { key: 'collected', label: 'Collected' },
          { key: 'completed', label: 'Completed' },
        ],
        rows: filtered.flatMap((g: any) => g.deals.map((d: any, i: number) => ({
          organisation: g.org,
          deal: d.deal_name || ('Deal ' + (i + 1)),
          stage: d.deal_completed ? 'Deal Closed' : d.stage,
          value: d.purchase_order?.value || 0,
          collected: (d.payments || []).reduce((t: number, p: any) => t + (p.amount || 0), 0),
          completed: d.deal_completed ? 'Yes' : 'No',
        }))),
      },
    ],
  }], [filtered, search]);

  /* The three figures that answer "how much of this is real money". */
  const totalValue = filtered.reduce((t, g) => t + g.totalValue, 0);
  const totalCollected = filtered.reduce((t, g) => t + g.totalCollected, 0);

  return (
    <div className="page-column">
      <PageHeader
        title="Customers"
        purpose="Every organisation that has reached Approach, and what each has bought."
        exportPages={exportPages}
      />

      {grouped.length > 0 && (
        <Card className="mb-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-5 gap-x-4">
            <Stat label="Companies" value={String(filtered.length)} />
            <Stat label="Deals" value={String(filtered.reduce((t, g) => t + g.dealCount, 0))} />
            <Stat label="Order Value" value={fmtCur(totalValue)} />
            <Stat label="Collected" value={fmtCur(totalCollected)} tone="positive" />
          </div>
        </Card>
      )}

      <Card padded={false}>
        <div className="flex gap-2 items-center flex-wrap px-5 py-3.5">
          <div className="relative flex-1 min-w-[180px] max-w-[280px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Customers"
              className={`${controlClass} w-full pl-8`}
            />
          </div>
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-[12.5px] font-bold text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear
            </button>
          )}
          <span className="text-[11.5px] text-muted-foreground ml-auto">{filtered.length} shown</span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title={grouped.length === 0 ? 'No Customers Yet' : 'No Customers Match'}
              hint={grouped.length === 0
                ? 'An organisation becomes a customer the moment one of its deals reaches Approach.'
                : 'Try clearing the search above.'}
            />
          </div>
        ) : (
          filtered.map((g) => (
            <div key={g.org} className="border-t border-ink-soft">
              <div
                className="flex items-center gap-3 px-5 py-3.5 cursor-pointer hover:bg-muted/30 transition-colors flex-wrap"
                onClick={() => (g.dealCount === 1
                  ? navigate(`/crm/${g.deals[0].id}`)
                  : setExpandedOrg(expandedOrg === g.org ? null : g.org))}
              >
                {g.dealCount > 1 && (
                  <ChevronRight
                    className={`w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform ${expandedOrg === g.org ? 'rotate-90' : ''}`}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13px] font-bold truncate">{g.org}</span>
                    {g.allPaid && (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-green-600 text-white">
                        <CheckCircle className="w-3 h-3" /> Fully Paid
                      </span>
                    )}
                  </div>
                  <div className="text-[11.5px] text-muted-foreground truncate">
                    {[g.sp, `${g.dealCount} deal${g.dealCount > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
                    {g.totalCollected > 0 && ` · ${fmtCur(g.totalCollected)} collected`}
                  </div>
                </div>
                {g.totalValue > 0 && (
                  <span className="text-[13px] font-bold tabular-nums flex-shrink-0">{fmtCur(g.totalValue)}</span>
                )}
              </div>

              {expandedOrg === g.org && g.dealCount > 1 && (
                <div className="border-t border-ink-soft bg-muted/20">
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 px-5 py-4">
                    {g.deals.map((d, i) => {
                      /* A completed deal is shown as finished — green, marked
                         Completed, and no longer described by a stage it has
                         already left behind. */
                      const done = !!d.deal_completed;
                      const paid = done || isFullyPaid(d);
                      return (
                        <button
                          key={d.id}
                          onClick={() => navigate(`/crm/${d.id}`)}
                          className={`card-quiet p-3.5 text-left transition-colors hover:border-bss-red/40 ${
                            paid ? 'bg-green-50/70 dark:bg-green-950/20' : ''
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-[12.5px] font-bold truncate">
                              {(d as any).deal_name || `Deal ${i + 1}`}
                            </span>
                            {paid && <CheckCircle className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />}
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">
                            {done ? 'Deal Closed' : d.stage} · {fmtDate(d.created_at)}
                          </div>
                          {d.purchase_order && (
                            <div className={`text-[12px] font-bold tabular-nums mt-1.5 ${paid ? 'text-green-700 dark:text-green-400' : ''}`}>
                              {paid ? `${fmtCur(d.purchase_order.value)} paid` : fmtCur(d.purchase_order.value)}
                            </div>
                          )}
                          {done && (
                            <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-green-600 text-white text-[10px] font-bold">
                              Completed
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="px-5 pb-4">
                    <button
                      onClick={() => handleRecordInteraction(g.org)}
                      className="btn-outline py-1.5 text-[12.5px]"
                    >
                      <Plus className="w-3.5 h-3.5" /> Record Another Interaction
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
