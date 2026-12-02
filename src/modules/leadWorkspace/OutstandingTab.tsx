import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate, todayISO, uid, sum, getAgeingBucket, getAgeingColor } from '@/utils';
import { sendTemplateEmail } from '@/utils/gmail';
import { AlertCircle, Calendar, MessageSquare } from 'lucide-react';
import type { Lead } from '@/types';

interface Props { lead: Lead; }

export function OutstandingTab({ lead }: Props) {
  const { updateLead, addActivity } = useDataStore();
  const [promiseDate, setPromiseDate] = useState('');
  const [financeNote, setFinanceNote] = useState('');

  const poVal = lead.purchase_order?.value || 0;
  const paid = sum(lead.payments || [], (p) => p.amount);
  const balance = poVal - paid;
  const days = lead.purchase_order ? Math.floor((Date.now() - new Date(lead.purchase_order.date).getTime()) / 864e5) : 0;
  const bucket = getAgeingBucket(days);
  const bucketColor = getAgeingColor(bucket);

  // Get metadata from lead (stored in notes or activities)
  const promiseToPayDate = (lead as any).promise_to_pay_date;
  const lastReminder = (lead as any).last_reminder_date;

  function setPromiseToPay() {
    if (!promiseDate) return;
    updateLead(lead.id, { promise_to_pay_date: promiseDate } as any);
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'followup_done', description: `📅 Promise to pay set: ${fmtDate(promiseDate)}`, created_by: '', created_at: new Date().toISOString() });
    setPromiseDate('');
  }

  function addFinanceNote() {
    if (!financeNote.trim()) return;
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'note_added', description: `💰 Finance: ${financeNote}`, created_by: '', created_at: new Date().toISOString() });
    setFinanceNote('');
  }

  function sendReminder() {
    sendTemplateEmail(lead, 'payment');
    updateLead(lead.id, { last_reminder_date: todayISO() } as any);
  }

  const inp = "w-full px-2.5 py-[7px] rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30";

  if (balance <= 0 && poVal > 0) {
    return (
      <div className="text-center py-12">
        <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-950/30 flex items-center justify-center mx-auto mb-3"><AlertCircle className="w-5 h-5 text-green-600" /></div>
        <div className="text-sm font-bold text-green-600">Fully Collected</div>
        <div className="text-xs text-muted-foreground mt-1">PO {fmtCur(poVal)} — 100% collected</div>
      </div>
    );
  }

  if (poVal === 0) {
    return <div className="text-center py-12 text-xs text-muted-foreground">No Purchase Order — Nothing Outstanding</div>;
  }

  return (
    <div>
      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <div className="card-quiet p-4 text-center">
          <div className="text-[9px] text-muted-foreground uppercase font-semibold">Outstanding</div>
          <div className="text-xl font-extrabold text-bss-red">{fmtCur(balance)}</div>
        </div>
        <div className="card-quiet p-4 text-center">
          <div className="text-[9px] text-muted-foreground uppercase font-semibold">Ageing</div>
          <div className="text-xl font-extrabold" style={{ color: bucketColor }}>{days} days</div>
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: bucketColor + '18', color: bucketColor }}>{bucket}</span>
        </div>
        <div className="card-quiet p-4 text-center">
          <div className="text-[9px] text-muted-foreground uppercase font-semibold">Recovery</div>
          <div className="text-xl font-extrabold text-green-600">{Math.round((paid / poVal) * 100)}%</div>
        </div>
        <div className="card-quiet p-4 text-center">
          <div className="text-[9px] text-muted-foreground uppercase font-semibold">Promise To Pay</div>
          <div className="text-sm font-bold">{promiseToPayDate ? fmtDate(promiseToPayDate) : '—'}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Promise to Pay */}
        <div className="card-bold p-5">
          <h4 className="text-xs font-bold mb-2 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-amber-500" /> Promise To Pay</h4>
          <div className="flex gap-2">
            <input type="date" value={promiseDate} onChange={(e) => setPromiseDate(e.target.value)} className={`flex-1 ${inp}`} />
            <button onClick={setPromiseToPay} disabled={!promiseDate} className="px-3 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Set</button>
          </div>
          <button onClick={sendReminder} className="inline-flex items-center gap-1 mt-2 text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline">
            📧 Send Payment Reminder
          </button>
          {lastReminder && <div className="text-[9px] text-muted-foreground mt-1">Last reminder: {fmtDate(lastReminder)}</div>}
        </div>

        {/* Finance Notes */}
        <div className="card-bold p-5">
          <h4 className="text-xs font-bold mb-2 flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5 text-purple-500" /> Finance Notes</h4>
          <div className="flex gap-2">
            <input value={financeNote} onChange={(e) => setFinanceNote(e.target.value)} placeholder="Add finance note..." className={`flex-1 ${inp}`}
              onKeyDown={(e) => { if (e.key === 'Enter') addFinanceNote(); }} />
            <button onClick={addFinanceNote} disabled={!financeNote.trim()} className="px-3 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Add</button>
          </div>
        </div>
      </div>
    </div>
  );
}
