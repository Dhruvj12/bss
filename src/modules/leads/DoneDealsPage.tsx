import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate, matchesSearch } from '@/utils';
import { PageHeader, Card, EmptyState, Stat, controlClass } from '@/components/shared/Page';
import { orderValue, paidValue } from '@/services/stageGates';
import { Search, CheckCircle2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Select } from '@/components/shared/Select';

/**
 * DONE DEALS
 *
 * Every deal that has been paid for in full, or closed by hand. A finished
 * deal is deliberately absent from Leads and from the pipeline — it is no
 * longer work, and leaving it there makes the pipeline read as busier than
 * it is. It lives here, and against its customer.
 */
export function DoneDealsPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const { leads, salespersons, reopenDeal } = useDataStore();
  const [search, setSearch] = useState('');
  const [spFilter, setSpFilter] = useState('');

  useEffect(() => { setActiveModule('done deals'); }, [setActiveModule]);

  const done = useMemo(
    () => leads
      .filter((l) => l.deal_completed)
      .sort((a, b) => (b.deal_completed_at || '').localeCompare(a.deal_completed_at || '')),
    [leads],
  );

  const filtered = useMemo(() => done.filter((l) => {
    if (spFilter && l.salesperson_id !== spFilter) return false;
    if (search) return matchesSearch(`${l.organization} ${l.contact_name} ${l.deal_name || ''}`, search);
    return true;
  }), [done, spFilter, search]);

  const totalValue = filtered.reduce((t, l) => t + orderValue(l), 0);
  const totalCollected = filtered.reduce((t, l) => t + paidValue(l), 0);
  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name || '—';

  const exportRows = filtered.map((l) => ({
    organisation: l.organization,
    deal: l.deal_name || '',
    contact: l.contact_name,
    salesperson: spName(l.salesperson_id),
    order_value: orderValue(l),
    collected: paidValue(l),
    closed_as: l.resolution_code || 'Completed',
    completed_on: l.deal_completed_at ? fmtDate(l.deal_completed_at.slice(0, 10)) : '',
  }));

  return (
    <div className="page-column">
      <PageHeader
        title="Done Deals"
        purpose={`${done.length} completed · every deal that has been paid for in full or closed`}
        exportData={{
          columns: [
            { key: 'organisation', label: 'Organisation' },
            { key: 'deal', label: 'Deal' },
            { key: 'contact', label: 'Contact' },
            { key: 'salesperson', label: 'Salesperson' },
            { key: 'order_value', label: 'Order Value' },
            { key: 'collected', label: 'Collected' },
            { key: 'closed_as', label: 'Closed As' },
            { key: 'completed_on', label: 'Completed On' },
          ],
          rows: exportRows,
        }}
      />

      {done.length > 0 && (
        <Card className="mb-5">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-y-5 gap-x-4">
            <Stat label="Completed Deals" value={String(filtered.length)} tone="positive" />
            <Stat label="Order Value" value={fmtCur(totalValue)} />
            <Stat label="Collected" value={fmtCur(totalCollected)} tone="positive" />
          </div>
        </Card>
      )}

      <Card padded={false}>
        <div className="flex gap-2 items-center flex-wrap px-5 py-3.5">
          <div className="relative flex-1 min-w-[180px] max-w-[260px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Done Deals"
              className={`${controlClass} w-full pl-8`}
            />
          </div>
          <Select value={spFilter} onChange={(e) => setSpFilter(e.target.value)} className={controlClass}>
            <option value="">Anyone</option>
            {salespersons.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
          </Select>
          <span className="text-[11.5px] text-muted-foreground ml-auto">{filtered.length} shown</span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title={done.length === 0 ? 'No Deals Completed Yet' : 'No Done Deals Match'}
              hint={done.length === 0
                ? 'A deal arrives here the moment its full payment is received, or when it is closed from the Collection stage.'
                : 'Try clearing the filters above.'}
            />
          </div>
        ) : (
          filtered.map((l) => {
            const value = orderValue(l);
            const paid = paidValue(l);
            return (
              <div
                key={l.id}
                className="flex items-center gap-3 px-5 py-3.5 border-t border-ink-soft
                           bg-green-50/60 dark:bg-green-950/15 hover:bg-green-50 dark:hover:bg-green-950/25
                           transition-colors flex-wrap"
              >
                <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" strokeWidth={2.5} />
                <div
                  className="min-w-0 flex-1 cursor-pointer"
                  onClick={() => navigate(`/crm/${l.id}`)}
                >
                  <div className="text-[13px] font-bold truncate">
                    {l.organization}
                    {l.deal_name && <span className="text-muted-foreground font-medium"> · {l.deal_name}</span>}
                  </div>
                  <div className="text-[11.5px] text-muted-foreground truncate">
                    {l.contact_name} · {spName(l.salesperson_id)}
                    {l.deal_completed_at && ` · Completed ${fmtDate(l.deal_completed_at.slice(0, 10))}`}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[13px] font-bold tabular-nums">{fmtCur(value)}</div>
                  <div className="text-[11px] text-green-700 dark:text-green-400 tabular-nums">
                    {fmtCur(paid)} collected
                  </div>
                </div>

                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-green-600 text-white flex-shrink-0">
                  {l.resolution_code || 'Completed'}
                </span>

                {/* Closing a deal by mistake must not be a one-way door. */}
                <button
                  onClick={() => {
                    reopenDeal(l.id);
                    toast.success(`${l.organization} is back in the pipeline`, {
                      description: 'It returns to the Collection stage where it left off.',
                    });
                  }}
                  title="Put This Deal Back Into The Pipeline"
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors flex-shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}
