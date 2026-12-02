import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader, Card, Table, Th, Td, Tr, Status, EmptyState, controlClass } from '@/components/shared/Page';
import { useScopeMeta } from '@/hooks/useScopeMeta';
import { fmtCur, fmtDate, sum } from '@/utils';
import { Select } from '@/components/shared/Select';

export function PurchaseOrdersPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const { leads, salespersons } = useDataStore();
  useEffect(() => { setActiveModule('purchase orders'); }, [setActiveModule]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showDates, setShowDates] = useState(false);

  const allPO = useMemo(
    () => leads.filter((l) => l.purchase_order)
      .map((l) => ({ ...l.purchase_order!, cust: l.organization, sp: l.salesperson_id, lid: l.id })),
    [leads],
  );

  const filtered = allPO.filter((p) => {
    if (search && !p.cust.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter && p.status !== statusFilter) return false;
    if (startDate && p.date < startDate) return false;
    if (endDate && p.date > endDate) return false;
    return true;
  });

  const anyFilter = !!(search || statusFilter || startDate || endDate);

  const scopeMeta = useScopeMeta();
  const exportPages = useMemo(() => [{
    name: 'Purchase Orders',
    sections: [
      { title: 'Scope', meta: [...scopeMeta, ['Status Filter', statusFilter || 'Any Status'],
        ['From', startDate || 'Any'], ['To', endDate || 'Any']] as Array<[string, string | number]> },
      {
        title: 'Purchase Orders',
        columns: [
          { key: 'number', label: 'PO Number' },
          { key: 'date', label: 'Date' },
          { key: 'customer', label: 'Customer' },
          { key: 'value', label: 'Value' },
          { key: 'status', label: 'Status' },
          { key: 'salesperson', label: 'Salesperson' },
        ],
        rows: filtered.map((p: any) => ({
          number: p.po_number, date: p.date, customer: p.cust, value: p.value,
          status: p.status, salesperson: salespersons.find((sp) => sp.id === p.sp)?.name || '',
        })),
      },
    ],
  }], [filtered, scopeMeta, statusFilter, startDate, endDate, salespersons]);

  return (
    <div className="page-column">
      <PageHeader title="Purchase Orders" purpose="What the customer has confirmed, and what it is worth." exportPages={exportPages} />

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Purchase Orders</div>
            <div className="text-[22px] font-bold leading-tight mt-1 tabular-nums">{allPO.length}</div>
          </div>
          <div>
            <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">Confirmed Value</div>
            <div className="text-[22px] font-bold leading-tight mt-1 tabular-nums">{fmtCur(sum(allPO, (p) => p.value))}</div>
          </div>
        </div>
      </Card>

      <Card padded={false}>
        <div className="flex gap-2 items-center flex-wrap px-5 py-3.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Customer"
            className={`${controlClass} w-full max-w-[220px]`}
          />
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={controlClass}>
            <option value="">Any Status</option><option>Active</option><option>Completed</option>
          </Select>
          {/* Date range is an advanced option — out of the way until asked for */}
          <button
            onClick={() => setShowDates(!showDates)}
            className="text-[11.5px] text-muted-foreground hover:text-foreground transition-colors"
          >
            {showDates ? 'Hide dates' : 'Date range'}
          </button>
          {showDates && (
            <>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={controlClass} title="From" />
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={controlClass} title="To" />
            </>
          )}
          {anyFilter && (
            <button
              onClick={() => { setSearch(''); setStatusFilter(''); setStartDate(''); setEndDate(''); }}
              className="text-[11.5px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title="No Purchase Orders Here"
              hint={allPO.length > 0 ? 'Nothing matches these filters.' : 'A purchase order recorded against a lead appears here.'}
            />
          </div>
        ) : (
          <Table head={<>
            <Th>Date</Th><Th>PO Number</Th><Th>Customer</Th><Th align="right">Value</Th><Th>Status</Th>
          </>}>
            {filtered.map((po) => (
              <Tr key={po.id} onClick={() => navigate(`/crm/${po.lid}?tab=orders`)}>
                <Td muted>{fmtDate(po.date)}</Td>
                <Td mono>{po.po_number}</Td>
                <Td className="font-medium">{po.cust}</Td>
                <Td align="right">{fmtCur(po.value)}</Td>
                <Td><Status value={po.status} tone={po.status === 'Completed' ? 'good' : undefined} /></Td>
              </Tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
