import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { useHierarchyFilter } from '@/hooks/useHierarchyFilter';
import { HierarchyFilterBar } from '@/components/shared/HierarchyFilterBar';
import { PageHeader, Card, Table, Th, Td, Tr, EmptyState, controlClass } from '@/components/shared/Page';
import { useScopeMeta } from '@/hooks/useScopeMeta';
import { applyScopeToLeads, inPeriod } from '@/services/hierarchy';
import { fmtCur, fmtDate, pct, sum, todayISO, uid } from '@/utils';
import { Plus } from 'lucide-react';
import { Req } from '@/components/shared/Req';
import { MicButton } from '@/components/shared/NotesField';
import { Select } from '@/components/shared/Select';

/**
 * Collections answers one question: what money has come in?
 *
 * Ageing and balances belong to Outstanding, which is a separate page —
 * the two are deliberately not merged.
 */
export function CollectionPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const store = useDataStore();
  const { leads, salespersons, updateLead, addActivity } = store;
  useEffect(() => { setActiveModule('collection'); }, [setActiveModule]);

  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ lead_id: '', amount: '', payment_type: 'Partial Payment', payment_mode: 'NEFT', reference_number: '', invoice_number: '', remarks: '', date: todayISO() });

  // Standard hierarchy scope: Company View → Entity → Vertical → Salesperson → Period
  const scope = useHierarchyFilter();
  const scopedLeads = useMemo(
    () => applyScopeToLeads(leads, scope, store.products || [], store.verticals || []),
    [leads, scope.entityId, scope.verticalId, scope.salespersonId, store.products, store.verticals],
  );

  const C = useMemo(() => {
    // Period applies to each payment's own date.
    const allPay = scopedLeads
      .flatMap((l) => (l.payments || []).map((p) => ({ ...p, cust: l.organization, sp: l.salesperson_id, lid: l.id })))
      .filter((p) => (!scope.startDate && !scope.endDate) || inPeriod(scope, p.date))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const tCol = sum(allPay, (p) => p.amount);
    const poLeads = scopedLeads.filter((l) => l.purchase_order);
    const tPO = sum(poLeads, (l) => l.purchase_order?.value || 0);
    const outstanding = sum(poLeads, (l) => {
      const paid = sum(l.payments || [], (p) => p.amount);
      return Math.max(0, (l.purchase_order!.value || 0) - paid);
    });
    return { allPay, tCol, tPO, outstanding };
  }, [scopedLeads, scope.startDate, scope.endDate]);

  const rows = C.allPay.filter((p) => !search || p.cust.toLowerCase().includes(search.toLowerCase()));
  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name || '';
  const poCustomers = leads.filter((l) => l.purchase_order).map((l) => ({ id: l.id, name: l.organization }));

  function handlePayment() {
    if (!form.lead_id || !form.amount) return;
    const lead = leads.find((l) => l.id === form.lead_id);
    if (!lead) return;
    const payment = { id: uid(), lead_id: form.lead_id, date: form.date, amount: Number(form.amount), payment_type: form.payment_type as any, payment_mode: form.payment_mode as any, reference_number: form.reference_number, invoice_number: form.invoice_number, remarks: form.remarks, created_at: new Date().toISOString() };
    updateLead(form.lead_id, { payments: [...(lead.payments || []), payment] });
    addActivity({ id: uid(), lead_id: form.lead_id, entity_type: 'lead', entity_id: form.lead_id, activity_type: 'payment_received', description: `Payment ${fmtCur(payment.amount)} via ${payment.payment_mode}`, metadata: { paymentId: payment.id }, created_by: '', created_at: new Date().toISOString() });
    setShowForm(false);
    setForm({ lead_id: '', amount: '', payment_type: 'Partial Payment', payment_mode: 'NEFT', reference_number: '', invoice_number: '', remarks: '', date: todayISO() });
  }

  const label = "block text-[11px] font-medium text-muted-foreground mb-1";
  const field = "w-full px-2.5 py-2 rounded-md border border-ink-soft bg-card text-[12px] focus:outline-none focus:ring-1 focus:ring-bss-red/30";

  const scopeMeta = useScopeMeta();
  const exportPages = useMemo(() => [{
    name: 'Collections',
    sections: [
      { title: 'Scope', meta: [...scopeMeta, ['Search', search || 'None']] as Array<[string, string | number]> },
      { title: 'Summary', meta: [
        ['Total Collected', C.tCol], ['Total PO Value', C.tPO], ['Outstanding', C.outstanding],
      ] as Array<[string, string | number]> },
      {
        title: 'Payments Received',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'customer', label: 'Customer' },
          { key: 'amount', label: 'Amount' },
          { key: 'type', label: 'Type' },
          { key: 'mode', label: 'Mode' },
          { key: 'utr', label: 'UTR / Reference' },
          { key: 'invoice', label: 'Invoice' },
        ],
        rows: rows.map((p: any) => ({
          date: p.date, customer: p.cust, amount: p.amount,
          type: p.payment_type || '', mode: p.payment_mode || '',
          utr: p.reference_number || '', invoice: p.invoice_number || '',
        })),
      },
    ],
  }], [rows, C, scopeMeta, search]);

  return (
    <div className="page-column">
      <PageHeader
        exportPages={exportPages}
        title="Collections"
        purpose="Every payment received, newest first."
        actions={
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Record Payment
          </button>
        }
      />

      <HierarchyFilterBar />

      <Card className="mb-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-4 gap-x-4">
          {[
            { label: 'Collected', value: fmtCur(C.tCol) },
            { label: 'Still Outstanding', value: fmtCur(C.outstanding) },
            { label: 'Recovery', value: `${pct(C.tCol, C.tPO)}%` },
            { label: 'Payments', value: String(C.allPay.length) },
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
          {search && (
            <button onClick={() => setSearch('')} className="text-[11.5px] text-muted-foreground hover:text-foreground transition-colors">
              Clear
            </button>
          )}
          <span className="text-[11px] text-muted-foreground ml-auto">{rows.length} payments</span>
        </div>

        {rows.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title="No Payments Here"
              hint={C.allPay.length > 0 ? 'Nothing matches this search.' : 'Record a payment and it appears here immediately.'}
              action={
                <button
                  onClick={() => setShowForm(true)}
                  className="px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
                >
                  Record Payment
                </button>
              }
            />
          </div>
        ) : (
          <Table head={<>
            <Th>Date</Th><Th>Customer</Th><Th align="right">Amount</Th>
            <Th>Type</Th><Th>Mode</Th><Th>Reference</Th><Th>Salesperson</Th>
          </>}>
            {rows.map((p) => (
              <Tr key={p.id} onClick={() => navigate(`/crm/${p.lid}?tab=collection`)}>
                <Td muted>{fmtDate(p.date)}</Td>
                <Td className="font-medium">{p.cust}</Td>
                <Td align="right" className="font-semibold text-green-600 dark:text-green-400">{fmtCur(p.amount)}</Td>
                <Td muted>{p.payment_type}</Td>
                <Td muted>{p.payment_mode}</Td>
                <Td muted mono>{p.reference_number || '—'}</Td>
                <Td muted>{spName(p.sp)}</Td>
              </Tr>
            ))}
          </Table>
        )}
      </Card>

      {/* Record payment */}
      {showForm && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim p-4" onClick={() => setShowForm(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(460px,100%)] shadow-xl p-6">
            <h3 className="text-[15px] font-semibold tracking-tight mb-4">Record A Payment</h3>
            <div className="space-y-3">
              <div>
                <label className={label}>Customer <Req /></label>
                <Select value={form.lead_id} onChange={(e) => setForm((p) => ({ ...p, lead_id: e.target.value }))} className={field}>
                  <option value="">Select A Customer</option>
                  {poCustomers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label}>Amount (₹) <Req /></label>
                  <input type="number" value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} className={field} />
                </div>
                <div>
                  <label className={label}>Date</label>
                  <input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))} className={field} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label}>Type</label>
                  <Select value={form.payment_type} onChange={(e) => setForm((p) => ({ ...p, payment_type: e.target.value }))} className={field}>
                    {['Advance', 'Partial Payment', 'Full Payment'].map((t) => <option key={t}>{t}</option>)}
                  </Select>
                </div>
                <div>
                  <label className={label}>Mode</label>
                  <Select value={form.payment_mode} onChange={(e) => setForm((p) => ({ ...p, payment_mode: e.target.value }))} className={field}>
                    {['NEFT', 'RTGS', 'Cheque', 'Cash', 'UPI', 'DD'].map((t) => <option key={t}>{t}</option>)}
                  </Select>
                </div>
              </div>
              <div>
                <label className={label}>UTR / Reference</label>
                <input value={form.reference_number} onChange={(e) => setForm((p) => ({ ...p, reference_number: e.target.value }))} className={field} />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className={label}>Remarks</label>
                  <MicButton value={form.remarks} onChange={(v) => setForm((p) => ({ ...p, remarks: v }))} />
                </div>
                <textarea value={form.remarks} onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))} rows={2} className={`${field} resize-y`} placeholder="Type Or Dictate" />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded-md text-[12px] font-medium text-muted-foreground hover:bg-muted transition-colors">Cancel</button>
              <button onClick={handlePayment} disabled={!form.lead_id || !form.amount} className="px-4 py-1.5 rounded-md text-[12px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition-colors">Record Payment</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
