import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader, Card, Table, Th, Td, Tr, Status, EmptyState, controlClass } from '@/components/shared/Page';
import { useScopeMeta } from '@/hooks/useScopeMeta';
import { fmtCur, fmtDate, sum } from '@/utils';
import { Select } from '@/components/shared/Select';

export function SalesOrdersPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const { leads, salespersons } = useDataStore();
  useEffect(() => { setActiveModule('sales orders'); }, [setActiveModule]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showDates, setShowDates] = useState(false);

  const allSO = useMemo(
    () => leads.filter((l) => l.sales_order)
      .map((l) => ({ ...l.sales_order!, cust: l.organization, sp: l.salesperson_id, lid: l.id })),
    [leads],
  );

  const filtered = allSO.filter((s) => {
    if (search && !s.cust.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter && s.status !== statusFilter) return false;
    if (startDate && s.date < startDate) return false;
    if (endDate && s.date > endDate) return false;
    return true;
  });

  const anyFilter = !!(search || statusFilter || startDate || endDate);

  const scopeMeta = useScopeMeta();
  const exportPages = useMemo(() => [{
    name: 'Sales Orders',
    sections: [
      { title: 'Scope', meta: [...scopeMeta, ['Status Filter', statusFilter || 'Any Status'],
        ['From', startDate || 'Any'], ['To', endDate || 'Any']] as Array<[string, string | number]> },
      {
        title: 'Sales Orders',
        columns: [
          { key: 'number', label: 'SO Number' },
          { key: 'ref', label: 'Customer Reference' },
          { key: 'date', label: 'Date' },
          { key: 'customer', label: 'Customer' },
          { key: 'value', label: 'Value' },
          { key: 'status', label: 'Status' },
          { key: 'salesperson', label: 'Salesperson' },
        ],
        rows: filtered.map((x: any) => ({
          number: x.so_number, ref: x.customer_so_ref || '', date: x.date, customer: x.cust,
          value: x.value, status: x.status,
          salesperson: salespersons.find((sp) => sp.id === x.sp)?.name || '',
        })),
      },
    ],
  }], [filtered, scopeMeta, statusFilter, startDate, endDate, salespersons]);

  return (
    <div className="page-column">
      <PageHeader title="Sales Orders" purpose="What we have committed to deliver, and where each one has reached." exportPages={exportPages} />

      <Card className="mb-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-4 gap-x-4">
          {[
            { label: 'Sales Orders', value: String(allSO.length) },
            { label: 'Order Value', value: fmtCur(sum(allSO, (s) => s.value)) },
            { label: 'In Production', value: String(allSO.filter((s) => s.status === 'Production').length) },
            { label: 'Completed', value: String(allSO.filter((s) => s.status === 'Completed').length) },
          ].map((s) => (
            <div key={s.label}>
              <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">{s.label}</div>
              <div className="text-[20px] font-bold leading-tight mt-1 tabular-nums">{s.value}</div>
            </div>
          ))}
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
            <option value="">Any Status</option>
            <option>Production</option><option>Dispatch Ready</option><option>Dispatched</option>
            <option>Delivered</option><option>Installed</option><option>Completed</option>
          </Select>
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
              title="No Sales Orders Here"
              hint={allSO.length > 0 ? 'Nothing matches these filters.' : 'A sales order raised against a purchase order appears here.'}
            />
          </div>
        ) : (
          <Table head={<>
            <Th>Date</Th><Th>SO Number</Th><Th>Customer</Th>
            <Th align="right">Value</Th><Th>Status</Th><Th>Delivery</Th>
          </>}>
            {filtered.map((so) => (
              <Tr key={so.id} onClick={() => navigate(`/crm/${so.lid}?tab=orders`)}>
                <Td muted>{fmtDate(so.date)}</Td>
                <Td mono>{so.so_number}</Td>
                <Td className="font-medium">{so.cust}</Td>
                <Td align="right">{fmtCur(so.value)}</Td>
                <Td>
                  <Status
                    value={so.status}
                    tone={so.status === 'Completed' ? 'good' : so.status === 'Production' ? 'warn' : undefined}
                  />
                </Td>
                <Td muted>{fmtDate(so.delivery_date)}</Td>
              </Tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
