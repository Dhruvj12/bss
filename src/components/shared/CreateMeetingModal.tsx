import { useState } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { uid, todayISO } from '@/utils';
import { X } from 'lucide-react';
import { MEETING_TYPES } from '@/constants';
import type { Meeting } from '@/types';
import { Req } from '@/components/shared/Req';
import { MicButton } from '@/components/shared/NotesField';
import { Select } from '@/components/shared/Select';

export function CreateMeetingModal() {
  const { modalOpen, setModalOpen } = useAppStore();
  const { salespersons, leads, addMeeting, channels } = useDataStore();

  const [form, setForm] = useState({
    customer_name: '', contact_person: '', meeting_type: 'New Prospect',
    date: todayISO(), time: '10:00', salesperson_id: 's1',
    purpose: '', notes: '', location: '',
  });

  if (modalOpen !== 'meeting') return null;

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const customers = [...new Set(leads.map((l) => l.organization))];

  function handleSubmit() {
    if (!form.customer_name || !form.meeting_type || !form.date) return;

    const meeting: Meeting = {
      id: uid(),
      date: form.date,
      time: form.time,
      customer_name: form.customer_name,
      contact_person: form.contact_person,
      salesperson_id: form.salesperson_id,
      meeting_type: form.meeting_type as Meeting['meeting_type'],
      purpose: form.purpose,
      notes: form.notes,
      status: 'Scheduled',
      location: form.location,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    addMeeting(meeting);
    setModalOpen(null);
    setForm({
      customer_name: '', contact_person: '', meeting_type: 'New Prospect',
      date: todayISO(), time: '10:00', salesperson_id: 's1',
      purpose: '', notes: '', location: '',
    });
  }

  const inp = "w-full px-2.5 py-[7px] rounded-md border border-ink-soft bg-card text-sm focus:outline-none focus:ring-2 focus:ring-bss-red/20 focus:border-bss-red transition";
  const lbl = "block text-[11px] font-semibold text-foreground mb-1";

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setModalOpen(null)}>
      <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(520px,95%)] max-h-[88vh] overflow-auto shadow-2xl">
        {/* Header */}
        <div className="flex justify-between items-center px-5 py-3 border-b border-ink-soft sticky top-0 bg-card z-10 rounded-t-xl">
          <h3 className="text-[15px] font-bold">Log Meeting</h3>
          <button onClick={() => setModalOpen(null)} className="text-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>
        {/* Body */}
        <div className="px-5 py-4 space-y-2.5">
          {/* Customer */}
          <div>
            <label className={lbl}>Customer <Req /></label>
            <Select value={form.customer_name} onChange={(e) => set('customer_name', e.target.value)} className={inp}>
              <option value="">Select customer...</option>
              {customers.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            {/* Or type new */}
            {!form.customer_name && (
              <input
                className={`${inp} mt-1.5`}
                placeholder="Or type new customer name..."
                onChange={(e) => set('customer_name', e.target.value)}
              />
            )}
          </div>
          {/* Contact */}
          <div>
            <label className={lbl}>Contact Person</label>
            <input value={form.contact_person} onChange={(e) => set('contact_person', e.target.value)} className={inp} placeholder="Contact Name" />
          </div>
          {/* Meeting Type */}
          <div>
            <label className={lbl}>Meeting Type <Req /></label>
            <Select value={form.meeting_type} onChange={(e) => set('meeting_type', e.target.value)} className={inp}>
              {MEETING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              <option value="Channel Partner">Channel Partner</option>
            </Select>
          </div>
          {/* Channel Partner selector - shown when type is Channel Partner */}
          {form.meeting_type === 'Channel Partner' && (
          <div>
            <label className={lbl}>Select Channel Partner <Req /></label>
            <Select value={(form as any).channel_partner_id || ''} onChange={(e) => set('channel_partner_id', e.target.value)} className={inp}>
              <option value="">Select partner...</option>
              {channels.map((c) => <option key={c.id} value={c.id}>{c.organization}</option>)}
            </Select>
          </div>
          )}
          {/* Date + Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Date <Req /></label>
              <input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Time</label>
              <input type="time" value={form.time} onChange={(e) => set('time', e.target.value)} className={inp} />
            </div>
          </div>
          {/* Salesperson */}
          <div>
            <label className={lbl}>Salesperson</label>
            <Select value={form.salesperson_id} onChange={(e) => set('salesperson_id', e.target.value)} className={inp}>
              {salespersons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
          {/* Location */}
          <div>
            <label className={lbl}>Location</label>
            <input value={form.location} onChange={(e) => set('location', e.target.value)} className={inp} placeholder="Office / Site / Virtual" />
          </div>
          {/* Purpose */}
          <div>
            <label className={lbl}>Purpose</label>
            <input value={form.purpose} onChange={(e) => set('purpose', e.target.value)} className={inp} placeholder="Meeting Purpose" />
          </div>
          {/* Notes */}
          <div>
            <div className="flex items-center justify-between">
              <label className={lbl}>Notes</label>
              <MicButton value={form.notes} onChange={(v) => set('notes', v)} />
            </div>
            <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Type Or Dictate" />
          </div>
        </div>
        {/* Footer */}
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-ink-soft">
          <button onClick={() => setModalOpen(null)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-gray-200 hover:bg-gray-50 transition">Cancel</button>
          <button
            onClick={handleSubmit}
            disabled={!form.customer_name || !form.meeting_type || !form.date}
            className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition"
          >
            Log Meeting
          </button>
        </div>
      </div>
    </div>
  );
}
