import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { useHierarchyFilter } from '@/hooks/useHierarchyFilter';
import { HierarchyFilterBar } from '@/components/shared/HierarchyFilterBar';
import { PageHeader, Card, Table, Th, Td, Tr, Status, EmptyState, controlClass } from '@/components/shared/Page';
import { useScopeMeta } from '@/hooks/useScopeMeta';
import { applyScopeToLeads, inPeriod } from '@/services/hierarchy';
import { fmtCur, fmtDate, pct, sum } from '@/utils';
import { Select } from '@/components/shared/Select';

export function QuotationsPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const store = useDataStore();
  const { leads, salespersons } = store;
  useEffect(() => { setActiveModule('quotations'); }, [setActiveModule]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Standard hierarchy scope: Company View → Entity → Vertical → Salesperson → Period
  const scope = useHierarchyFilter();
  const scopedLeads = useMemo(
    () => applyScopeToLeads(leads, scope, store.products || [], store.verticals || []),
    [leads, scope.entityId, scope.verticalId, scope.salespersonId, store.products, store.verticals],
  );

  // Period applies to the quotation's own date, not the lead's.
  const allQ = useMemo(
    () => scopedLeads
      .flatMap((l) => (l.quotations || []).map((q) => ({ ...q, cust: l.organization, sp: l.salesperson_id, lid: l.id })))
      .filter((q) => inPeriod(scope, q.date) || (!scope.startDate && !scope.endDate)),
    [scopedLeads, scope.startDate, scope.endDate],
  );

  const filteredQ = allQ.filter((q) => {
    if (search && !q.cust.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter && q.status !== statusFilter) return false;
    return true;
  });
  const pendQ = allQ.filter((q) => q.status === 'Pending' || q.status === 'Sent');
  const accQ = allQ.filter((q) => q.status === 'Accepted');
  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name || '';

  const statusTone = (s: string) =>
    s === 'Accepted' ? 'good' as const
      : s === 'Rejected' || s === 'Expired' ? 'bad' as const
        : s === 'Revised' ? 'warn' as const : undefined;

  const scopeMeta = useScopeMeta();
  /** The scope in force, then every quotation it covers. */
  const exportPages = useMemo(() => [{
    name: 'Quotations',
    sections: [
      { title: 'Scope', meta: [...scopeMeta, ['Status Filter', statusFilter || 'Any Status'],
        ['Search', search || 'None']] as Array<[string, string | number]> },
      {
        title: 'Quotations',
        columns: [
          { key: 'number', label: 'Quotation No' },
          { key: 'date', label: 'Date' },
          { key: 'customer', label: 'Customer' },
          { key: 'revision', label: 'Revision' },
          { key: 'value', label: 'Value' },
          { key: 'status', label: 'Status' },
          { key: 'salesperson', label: 'Salesperson' },
        ],
        rows: filteredQ.map((q: any) => ({
          number: q.quotation_number, date: q.date, customer: q.cust,
          revision: q.revision, value: q.total, status: q.status,
          salesperson: salespersons.find((s) => s.id === q.sp)?.name || '',
        })),
      },
    ],
  }], [filteredQ, scopeMeta, statusFilter, search, salespersons]);

  return (
    <div className="page-column">
      <PageHeader title="Quotations" purpose="What we have offered, and how much of it converts." exportPages={exportPages} />

      <HierarchyFilterBar />

      {/* The four numbers that matter, without four cards */}
      <Card className="mb-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-4 gap-x-4">
          {[
            { label: 'Quotations', value: String(allQ.length) },
            { label: 'Awaiting Response', value: String(pendQ.length) },
            { label: 'Open Pipeline', value: fmtCur(sum(pendQ, (q) => q.total || 0)) },
            { label: 'Conversion', value: `${pct(accQ.length, allQ.length)}%` },
          ].map((s) => (
            <div key={s.label}>
              <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">{s.label}</div>
              <div className="text-[20px] font-bold leading-tight mt-1 tabular-nums">{s.value}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card padded={false}>
        {/* Module-specific filters only — hierarchy and period live above */}
        <div className="flex gap-2 items-center flex-wrap px-5 py-3.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Customer"
            className={`${controlClass} w-full max-w-[220px]`}
          />
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={controlClass}>
            <option value="">Any Status</option>
            <option>Draft</option><option>Sent</option><option>Pending</option>
            <option>Accepted</option><option>Rejected</option>
          </Select>
          {(search || statusFilter) && (
            <button
              onClick={() => { setSearch(''); setStatusFilter(''); }}
              className="text-[11.5px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {filteredQ.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title="No Quotations Here"
              hint={allQ.length > 0 ? 'Nothing matches these filters.' : 'Quotations raised against a lead appear here.'}
            />
          </div>
        ) : (
          <Table head={<>
            <Th>Date</Th><Th>Customer</Th><Th align="right">Value</Th>
            <Th>Rev</Th><Th>Status</Th><Th>Salesperson</Th>
          </>}>
            {filteredQ.map((q) => (
              <Tr key={q.id} onClick={() => navigate(`/crm/${q.lid}?tab=quotations`)}>
                <Td muted>{fmtDate(q.date)}</Td>
                <Td className="font-medium">{q.cust}</Td>
                <Td align="right">{fmtCur(q.total)}</Td>
                <Td muted>{q.revision}</Td>
                <Td><Status value={q.status} tone={statusTone(q.status)} /></Td>
                <Td muted>{spName(q.sp)}</Td>
              </Tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
