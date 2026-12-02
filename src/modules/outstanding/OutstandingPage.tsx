import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader, Card, Table, Th, Td, Tr, EmptyState, controlClass } from '@/components/shared/Page';
import { useScopeMeta } from '@/hooks/useScopeMeta';
import { fmtCur, pct, sum, getAgeingBucket, getAgeingColor } from '@/utils';
import type { AgeingBucket } from '@/utils';
import { Select } from '@/components/shared/Select';

export function OutstandingPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const { leads, salespersons } = useDataStore();
  useEffect(() => { setActiveModule('outstanding'); }, [setActiveModule]);

  const [search, setSearch] = useState('');
  const [ageingFilter, setAgeingFilter] = useState('');

  const C = useMemo(() => {
    const poLeads = leads.filter((l) => l.purchase_order);
    const tPO = sum(poLeads, (l) => l.purchase_order?.value || 0);
    const tCol = sum(leads.flatMap((l) => l.payments || []), (p) => p.amount);
    const obc = poLeads.map((l) => {
      const paid = sum(l.payments || [], (p) => p.amount);
      const bal = (l.purchase_order!.value || 0) - paid;
      const days = Math.floor((Date.now() - new Date(l.purchase_order!.date).getTime()) / 864e5);
      const bucket = getAgeingBucket(days);
      return { id: l.id, cust: l.organization, sp: l.salesperson_id, poVal: l.purchase_order!.value, poDate: l.purchase_order!.date, paid, bal, days, bucket };
    }).filter((o) => o.bal > 0);
    const outstanding = sum(obc, (o) => o.bal);
    const overdue = sum(obc.filter((o) => o.days > 30), (o) => o.bal);
    const ageing: Record<string, number> = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 };
    obc.forEach((o) => { ageing[o.bucket] += o.bal; });
    return { tPO, tCol, outstanding, overdue, obc, ageing, recovery: pct(tCol, tPO) };
  }, [leads]);

  // The filters above the table actually narrow the table.
  const rows = useMemo(() => C.obc.filter((o) => {
    if (search && !o.cust.toLowerCase().includes(search.toLowerCase())) return false;
    if (ageingFilter && o.bucket !== ageingFilter) return false;
    return true;
  }).sort((a, b) => b.bal - a.bal), [C.obc, search, ageingFilter]);

  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name || '';
  const maxAgeing = Math.max(...Object.values(C.ageing), 1);

  const spRows = salespersons
    .map((sp) => ({ name: sp.name, bal: sum(C.obc.filter((o) => o.sp === sp.id), (o) => o.bal) }))
    .filter((r) => r.bal > 0)
    .sort((a, b) => b.bal - a.bal);

  const scopeMeta = useScopeMeta();
  /** The totals that head the screen, the ageing split, then the debtors. */
  const exportPages = useMemo(() => [{
    name: 'Outstanding',
    sections: [
      { title: 'Scope', meta: [...scopeMeta, ['Ageing Filter', ageingFilter || 'Any Ageing'],
        ['Search', search || 'None']] as Array<[string, string | number]> },
      { title: 'Summary', meta: [
        ['Total PO Value', C.tPO], ['Total Collected', C.tCol],
        ['Outstanding', C.outstanding], ['Overdue Over 30 Days', C.overdue],
        ['Recovery Percent', C.recovery],
      ] as Array<[string, string | number]> },
      { title: 'Ageing', meta: Object.entries(C.ageing) as Array<[string, string | number]> },
      {
        title: 'Debtors',
        columns: [
          { key: 'customer', label: 'Customer' },
          { key: 'poDate', label: 'PO Date' },
          { key: 'poValue', label: 'PO Value' },
          { key: 'paid', label: 'Paid' },
          { key: 'balance', label: 'Balance' },
          { key: 'days', label: 'Days Outstanding' },
          { key: 'bucket', label: 'Ageing' },
          { key: 'salesperson', label: 'Salesperson' },
        ],
        rows: rows.map((o: any) => ({
          customer: o.cust, poDate: o.poDate, poValue: o.poVal, paid: o.paid,
          balance: o.bal, days: o.days, bucket: o.bucket, salesperson: spName(o.sp),
        })),
      },
    ],
  }], [rows, C, scopeMeta, ageingFilter, search]);

  return (
    <div className="page-column">
      <PageHeader title="Outstanding" purpose="What is owed to us, how old it is, and who is chasing it." exportPages={exportPages} />

      <Card className="mb-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-4 gap-x-4">
          <div>
            <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Total Outstanding</div>
            <div className="text-[22px] font-bold leading-tight mt-1 tabular-nums">{fmtCur(C.outstanding)}</div>
          </div>
          <div>
            <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Overdue &gt; 30 Days</div>
            <div className="text-[22px] font-bold leading-tight mt-1 tabular-nums text-bss-red">{fmtCur(C.overdue)}</div>
          </div>
          <div>
            <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Customers Owing</div>
            <div className="text-[22px] font-bold leading-tight mt-1 tabular-nums">{C.obc.length}</div>
          </div>
          <div>
            <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Recovery</div>
            <div className="text-[22px] font-bold leading-tight mt-1 tabular-nums">{C.recovery}%</div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* Ageing — bars, not a chart library, at this size */}
        <Card title="Ageing" subtitle="Click a band to filter the list below">
          <div className="space-y-3">
            {(Object.entries(C.ageing) as [AgeingBucket, number][]).map(([bucket, value]) => {
              const selected = ageingFilter === bucket;
              return (
                <button
                  key={bucket}
                  onClick={() => setAgeingFilter(selected ? '' : bucket)}
                  className="block w-full text-left"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={`text-[12px] ${selected ? 'font-semibold' : 'font-medium'}`}>{bucket} days</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">{fmtCur(value)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.max(2, (value / maxAgeing) * 100)}%`, background: getAgeingColor(bucket) }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card title="By Salesperson" subtitle="Who is carrying the balance">
          {spRows.length === 0 ? (
            <EmptyState title="Nothing Outstanding" />
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-800/60">
              {spRows.map((r) => (
                <div key={r.name} className="flex justify-between items-center py-2.5 first:pt-0 last:pb-0">
                  <span className="text-[12px] font-medium">{r.name}</span>
                  <span className="text-[12px] tabular-nums">{fmtCur(r.bal)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card padded={false}>
        <div className="flex gap-2 items-center flex-wrap px-5 py-3.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Customer"
            className={`${controlClass} w-full max-w-[220px]`}
          />
          <Select value={ageingFilter} onChange={(e) => setAgeingFilter(e.target.value)} className={controlClass}>
            <option value="">Any Ageing</option>
            <option value="0-30">0-30 days</option>
            <option value="31-60">31-60 days</option>
            <option value="61-90">61-90 days</option>
            <option value="90+">90+ days</option>
          </Select>
          {(search || ageingFilter) && (
            <button
              onClick={() => { setSearch(''); setAgeingFilter(''); }}
              className="text-[11.5px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear
            </button>
          )}
          <span className="text-[11px] text-muted-foreground ml-auto">
            {rows.length} of {C.obc.length}
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title="Nothing Outstanding Here"
              hint={C.obc.length > 0 ? 'Nothing matches these filters.' : 'Balances appear once a purchase order is part paid or unpaid.'}
            />
          </div>
        ) : (
          <Table head={<>
            <Th>Customer</Th><Th align="right">PO Value</Th><Th align="right">Paid</Th>
            <Th align="right">Balance</Th><Th align="right">Days</Th><Th>Ageing</Th><Th>Salesperson</Th>
          </>}>
            {rows.map((o) => (
              <Tr key={o.id} onClick={() => navigate(`/crm/${o.id}?tab=outstanding`)}>
                <Td className="font-medium">{o.cust}</Td>
                <Td align="right" muted>{fmtCur(o.poVal)}</Td>
                <Td align="right" muted>{fmtCur(o.paid)}</Td>
                <Td align="right" className="font-semibold">{fmtCur(o.bal)}</Td>
                <Td align="right" muted>{o.days}</Td>
                <Td>
                  <span className="text-[11.5px]" style={{ color: getAgeingColor(o.bucket) }}>{o.bucket}</span>
                </Td>
                <Td muted>{spName(o.sp)}</Td>
              </Tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
