import { useState } from 'react';
import { toast } from 'sonner';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate, todayISO, uid, sum } from '@/utils';
import { Plus, IndianRupee, Upload, FileText, Trash2, CheckCircle } from 'lucide-react';
import type { Lead } from '@/types';
import { Req } from '@/components/shared/Req';
import { MicButton } from '@/components/shared/NotesField';
import { Select } from '@/components/shared/Select';

interface Props { lead: Lead; }

export function CollectionTab({ lead }: Props) {
  const { updateLead, addActivity, resolutions, completeDeal } = useDataStore();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ amount: '', mode: 'NEFT', utr: '', invoice_number: '', invoice_date: '', payment_received_date: '', remarks: '', receipt_file: '' });
  const [dragOver, setDragOver] = useState(false);
  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const poVal = lead.purchase_order?.value || 0;
  const payments = lead.payments || [];
  const paid = sum(payments, (p) => p.amount);
  const balance = poVal - paid;
  const pct = poVal > 0 ? Math.round((paid / poVal) * 100) : 0;
  const inp = "w-full px-2.5 py-[7px] rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30";
  const lbl = "block text-[10px] text-muted-foreground font-semibold mb-0.5";

  function handleSubmit() {
    if (!form.amount || Number(form.amount) <= 0) return;
    const payment: any = {
      id: uid(), amount: Number(form.amount), mode: form.mode,
      utr: form.utr || undefined,
      invoice_number: form.invoice_number || undefined,
      invoice_date: form.invoice_date || undefined,
      payment_received_date: form.payment_received_date || todayISO(),
      payment_date: form.payment_received_date || todayISO(), // keep legacy field name for backward compat
      date: form.payment_received_date || todayISO(),
      remarks: form.remarks,
      receipt_file: form.receipt_file || undefined,
      created_at: new Date().toISOString(),
    };
    const newPayments = [...payments, payment];
    const newPaid = sum(newPayments, (p) => p.amount);
    const updates: any = { payments: newPayments };
    if (newPaid >= poVal && poVal > 0) {
      updates.next_action_date = undefined;
      updates.follow_up_date = undefined;
      // Auto-set Full Payment Received resolution
      const fullRes = resolutions.find((r) => r.stage === 'Collection' && r.name === 'Full Payment Received');
      if (fullRes) {
        updates.resolution_id = fullRes.id;
        updates.resolution_code = fullRes.code;
      }
    } else {
      updates.next_action_date = new Date(Date.now() + 7 * 864e5).toISOString().split('T')[0];
    }
    updateLead(lead.id, updates);
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'payment_received', description: `💰 Payment ₹${Number(form.amount).toLocaleString('en-IN')} received via ${form.mode}${form.utr ? ` (${form.utr})` : ''}${newPaid >= poVal ? ' — FULLY PAID ✓' : ''}`, metadata: { paymentId: payment.id, completedByThis: poVal > 0 && newPaid >= poVal && paid < poVal }, created_by: '', created_at: new Date().toISOString() });
    setShowForm(false); setForm({ amount: '', mode: 'NEFT', utr: '', invoice_number: '', invoice_date: '', payment_received_date: '', remarks: '', receipt_file: '' });
  }

  if (poVal === 0) return <div className="text-center py-8 text-xs text-muted-foreground">No purchase order — nothing to collect</div>;

  const fullyPaid = pct >= 100;

  return (
    <div>
      {/* Progress */}
      <div className={`bg-card rounded-lg border p-3 mb-3 ${fullyPaid ? 'border-green-400 dark:border-green-700 bg-green-50/40 dark:bg-green-950/10' : 'border-border'}`}>
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-xs font-bold flex items-center gap-1.5">
            {fullyPaid && <CheckCircle className="w-4 h-4 text-green-600" />}
            Collection Progress
          </span>
          <span className={`text-xs font-bold ${fullyPaid ? 'text-green-600' : ''}`}>{pct}%</span>
        </div>
        <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%`, background: pct >= 100 ? '#16a34a' : pct >= 50 ? '#d97706' : '#DC2626' }} />
        </div>
        <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
          <span>Collected: <strong className="text-green-600">{fmtCur(paid)}</strong></span>
          <span>Outstanding: <strong className="text-bss-red">{fmtCur(balance)}</strong></span>
          <span>PO: {fmtCur(poVal)}</span>
        </div>
      </div>

      {/* Record Payment */}
      {balance > 0 && !showForm && (
        <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700 transition mb-3"><Plus className="w-3 h-3" /> Record Payment</button>
      )}
      {fullyPaid && (
        <div className="text-center py-4 mb-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800">
          <CheckCircle className="w-6 h-6 text-green-600 mx-auto mb-1" />
          <div className="text-sm font-bold text-green-700 dark:text-green-400">Fully Collected ✓</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">
            Recorded As Full Payment Received — This Deal Is Done
          </div>
        </div>
      )}

      {/* Sometimes a balance is written off or settled by agreement. Closing
          the collection finishes the deal without pretending it was paid. */}
      {balance > 0 && !lead.deal_completed && (
        <button
          onClick={() => {
            completeDeal(lead.id, 'Collection Closed');
            addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'payment_received', description: `Collection closed with ${fmtCur(balance)} outstanding`, created_by: '', created_at: new Date().toISOString() });
            toast.success('Deal closed', { description: 'It now appears under Done Deals.' });
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border-2 border-ink-soft hover:border-ink transition-colors mb-3 ml-2"
        >
          <CheckCircle className="w-3.5 h-3.5 text-green-600" /> Close Collection
        </button>
      )}

      {showForm && (
        <div className="card-bold p-5 mb-3">
          <h4 className="text-xs font-bold mb-3 flex items-center gap-1.5"><IndianRupee className="w-3.5 h-3.5 text-bss-red" /> Record Payment</h4>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-3">
            <div><label className={lbl}>Amount (₹) <Req /></label><input type="number" value={form.amount} onChange={(e) => set('amount', e.target.value)} className={inp} placeholder={`Max ${fmtCur(balance)}`} autoFocus /></div>
            <div><label className={lbl}>Mode</label><Select value={form.mode} onChange={(e) => set('mode', e.target.value)} className={inp}><option>NEFT</option><option>RTGS</option><option>Cheque</option><option>Cash</option><option>UPI</option><option>DD</option></Select></div>
            <div><label className={lbl}>UTR / Reference</label><input value={form.utr} onChange={(e) => set('utr', e.target.value)} className={inp} placeholder="Transaction Ref" /></div>
            <div><label className={lbl}>Invoice Number</label><input value={form.invoice_number} onChange={(e) => set('invoice_number', e.target.value)} className={inp} placeholder="INV-001" /></div>
            <div><label className={lbl}>Invoice Date</label><input type="date" value={form.invoice_date} onChange={(e) => set('invoice_date', e.target.value)} className={inp} /></div>
            <div><label className={lbl}>Payment Received Date</label><input type="date" value={form.payment_received_date} onChange={(e) => set('payment_received_date', e.target.value)} className={inp} /></div>
            <div className="md:col-span-3">
              <div className="flex items-center justify-between">
                <label className={lbl}>Remarks</label>
                <MicButton value={form.remarks} onChange={(v) => set('remarks', v)} />
              </div>
              <textarea value={form.remarks} onChange={(e) => set('remarks', e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Notes — Type Or Dictate" />
            </div>
          </div>
          {/* Receipt upload */}
          <label className={lbl}>Receipt / Proof</label>
          <div onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) set('receipt_file', f.name); }}
            className={`border-2 border-dashed rounded-lg p-3 text-center cursor-pointer transition mb-3 ${dragOver ? 'border-bss-red bg-red-50/20' : 'border-border hover:border-gray-400'}`}>
            {form.receipt_file ? (
              <div className="flex items-center justify-center gap-2"><FileText className="w-4 h-4 text-green-600" /><span className="text-xs font-semibold text-green-700">{form.receipt_file}</span><button onClick={() => set('receipt_file', '')} className="text-foreground hover:text-bss-red"><Trash2 className="w-3 h-3" /></button></div>
            ) : (<><Upload className="w-4 h-4 text-muted-foreground mx-auto mb-0.5" /><div className="text-[10px] text-muted-foreground">Drag & drop receipt or <span className="text-blue-600 font-semibold">browse</span></div></>)}
          </div>
          <div className="flex gap-2">
            <button onClick={handleSubmit} disabled={!form.amount || Number(form.amount) <= 0} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Record Payment</button>
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
          </div>
        </div>
      )}

      {/* Payment history */}
      <h4 className="text-xs font-bold mb-2">Payment History ({payments.length})</h4>
      {payments.length === 0 && <div className="text-center py-4 text-xs text-muted-foreground border border-dashed border-border rounded-lg">No Payments Recorded</div>}
      {payments.map((p: any) => (
        <div key={p.id} className="card-quiet p-2.5 mb-1.5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-green-50 dark:bg-green-950/20 flex items-center justify-center flex-shrink-0"><IndianRupee className="w-3.5 h-3.5 text-green-600" /></div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-green-600">{fmtCur(p.amount)}</div>
            <div className="text-[10px] text-muted-foreground">{p.mode}{p.utr ? ` · ${p.utr}` : ''}{p.invoice_number ? ` · ${p.invoice_number}` : ''} · Received {fmtDate(p.payment_received_date || p.payment_date || p.date)}</div>
            {p.remarks && <div className="text-[9px] text-muted-foreground italic mt-0.5">{p.remarks}</div>}
          </div>
          {p.receipt_file && <span className="text-[9px] text-blue-600 flex items-center gap-0.5"><FileText className="w-3 h-3" />{p.receipt_file}</span>}
        </div>
      ))}
    </div>
  );
}
