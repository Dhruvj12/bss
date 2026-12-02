import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDataStore } from '@/services/dataStore';
import { fmtDate, todayISO, sum } from '@/utils';
import { sendTemplateEmail } from '@/utils/gmail';
import { Bell, X, ArrowRight, Calendar, FileText, IndianRupee, Phone, Mail, Check, Clock, Package } from 'lucide-react';

// Only show meeting notification after meeting date+time has passed
const isMeetingPast = (date: string, time?: string): boolean => {
  const timeStr = time || '23:59';
  return new Date(`${date}T${timeStr}:00`).getTime() < Date.now();
};

const DISMISSED_KEY = 'bss_notif_dismissed_v2';
function loadDismissed(): Set<string> {
  try { const r = localStorage.getItem(DISMISSED_KEY); if (r) return new Set(JSON.parse(r)); } catch {}
  return new Set();
}

export function NotificationPanel() {
  const navigate = useNavigate();
  const { leads, meetings, updateLead } = useDataStore();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(() => loadDismissed());
  const td = todayISO();

  const dismiss = (id: string) => {
    setDismissed((prev) => {
      const next = new Set(prev).add(id);
      try { localStorage.setItem(DISMISSED_KEY, JSON.stringify([...next])); } catch {}
      return next;
    });
  };

  const items = useMemo(() => {
    const seen = new Set<string>(); // dedupe by id
    const list: Array<{ id: string; type: string; icon: React.ReactNode; color: string; title: string; sub: string; leadId?: string; tab?: string; urgent?: boolean }> = [];

    const add = (item: typeof list[0]) => {
      if (!dismissed.has(item.id) && !seen.has(item.id)) {
        seen.add(item.id);
        list.push(item);
      }
    };

    // Overdue follow-ups (date is in the past)
    leads.filter((l) => !l.deal_completed && l.next_action_date && l.next_action_date < td).forEach((l) => {
      add({ id: `fu-${l.id}`, type: 'followup', icon: <Clock className="w-3.5 h-3.5" />, color: '#DC2626', title: 'Follow-Up Due', sub: l.organization, leadId: l.id, urgent: true });
    });

    // Past meetings needing outcome (only after meeting time has passed)
    meetings.filter((m) => m.status === 'Scheduled' && isMeetingPast(m.date, m.time)).forEach((m) => {
      const lead = leads.find((l) => l.organization === m.customer_name);
      add({ id: `mo-${m.id}`, type: 'meeting_outcome', icon: <Calendar className="w-3.5 h-3.5" />, color: '#d97706', title: `Outcome pending: ${m.customer_name}`, sub: `Meeting on ${fmtDate(m.date)} · ${m.time || ''}`, leadId: lead?.id, tab: 'meetings', urgent: true });
    });

    // Pending quotations (sent > 3 days ago)
    leads.forEach((l) => {
      (l.quotations || []).filter((q) => q.status === 'Sent' || q.status === 'Pending').forEach((q) => {
        const daysSince = Math.floor((Date.now() - new Date(q.date).getTime()) / 864e5);
        if (daysSince >= 3) add({ id: `q-${q.id}`, type: 'quote', icon: <FileText className="w-3.5 h-3.5" />, color: '#8b5cf6', title: `Quote pending: ${l.organization}`, sub: `${q.quotation_number} · ${daysSince} days ago`, leadId: l.id, tab: 'quotations' });
      });
    });

    // Outstanding > 30 days
    leads.filter((l) => l.purchase_order).forEach((l) => {
      const paid = sum(l.payments || [], (p) => p.amount);
      const bal = (l.purchase_order!.value || 0) - paid;
      if (bal > 0) {
        const days = Math.floor((Date.now() - new Date(l.purchase_order!.date).getTime()) / 864e5);
        if (days > 30) add({ id: `os-${l.id}`, type: 'outstanding', icon: <IndianRupee className="w-3.5 h-3.5" />, color: '#DC2626', title: `Outstanding: ${l.organization}`, sub: `₹${Math.round(bal / 1000)}K · ${days} days`, leadId: l.id, tab: 'outstanding', urgent: days > 60 });
      }
    });

    // Quote accepted but no PO
    leads.filter((l) => !l.purchase_order && (l.quotations || []).some((q) => q.status === 'Accepted')).forEach((l) => {
      add({ id: `ppo-${l.id}`, type: 'pending_po', icon: <FileText className="w-3.5 h-3.5" />, color: '#d97706', title: `PO pending: ${l.organization}`, sub: 'Quote accepted — awaiting PO', leadId: l.id, tab: 'orders' });
    });

    // PO but no SO
    leads.filter((l) => l.purchase_order && !l.sales_order).forEach((l) => {
      add({ id: `pso-${l.id}`, type: 'pending_so', icon: <Package className="w-3.5 h-3.5" />, color: '#0891b2', title: `SO pending: ${l.organization}`, sub: 'PO received — issue Sales Order', leadId: l.id, tab: 'orders' });
    });

    // Collection schedule overdue
    leads.forEach((l) => {
      ((l as any).collection_schedule || []).filter((cs: any) => !cs.collected && cs.date < td).forEach((cs: any) => {
        add({ id: `cs-${l.id}-${cs.date}`, type: 'collection_schedule', icon: <IndianRupee className="w-3.5 h-3.5" />, color: '#DC2626', title: `Collection overdue: ${l.organization}`, sub: `₹${cs.amount?.toLocaleString('en-IN')} due ${fmtDate(cs.date)}`, leadId: l.id, tab: 'orders', urgent: true });
      });
    });

    return list;
  }, [leads, meetings, td, dismissed]);

  const urgentCount = items.filter((i) => i.urgent).length;

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative p-2 rounded-lg hover:bg-muted transition">
        <Bell className="w-4.5 h-4.5 text-muted-foreground" />
        {items.length > 0 && (
          <span className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full text-[10px] font-bold text-white flex items-center justify-center px-0.5 ${urgentCount > 0 ? 'bg-bss-red animate-pulse' : 'bg-amber-500'}`}>{items.length}</span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 w-80 bg-card border border-border rounded-xl shadow-2xl z-50 max-h-[70vh] flex flex-col">
            <div className="flex justify-between items-center px-3 py-2 border-b border-border">
              <span className="text-xs font-bold">Notifications ({items.length})</span>
              {items.length > 0 && <button onClick={() => { items.forEach((i) => dismiss(i.id)); }} className="text-[10px] text-muted-foreground hover:text-foreground">Clear All</button>}
            </div>
            <div className="overflow-y-auto flex-1">
              {items.length === 0 && <div className="px-3 py-8 text-center text-xs text-muted-foreground">All caught up!</div>}
              {items.map((item) => (
                <div key={item.id} className={`px-3 py-2.5 border-b border-border/30 last:border-0 hover:bg-muted/20 transition ${item.urgent ? 'bg-red-50/30 dark:bg-red-950/5' : ''}`}>
                  <div className="flex gap-2">
                    <div className="mt-0.5 flex-shrink-0" style={{ color: item.color }}>{item.icon}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-semibold truncate">{item.title}</div>
                      <div className="text-[10px] text-muted-foreground">{item.sub}</div>
                      <div className="flex gap-1 mt-1.5">
                        {item.leadId && (
                          <button onClick={() => { navigate(`/crm/${item.leadId}${item.tab ? `?tab=${item.tab}` : ''}`); setOpen(false); }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-muted hover:bg-gray-200 dark:hover:bg-gray-700 transition">
                            <ArrowRight className="w-2.5 h-2.5" /> Open
                          </button>
                        )}
                        {item.type === 'followup' && item.leadId && (
                          <button onClick={() => { updateLead(item.leadId!, { next_action_date: undefined, follow_up_date: undefined }); dismiss(item.id); }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-green-600 bg-green-50 dark:bg-green-950/20 hover:bg-green-100 transition">
                            <Check className="w-2.5 h-2.5" /> Done
                          </button>
                        )}
                        {item.leadId && (() => { const ld = leads.find((l) => l.id === item.leadId); return ld?.contact_phone ? (
                          <button onClick={() => window.open(`tel:${ld.contact_phone}`)}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-green-600 bg-green-50 dark:bg-green-950/20 hover:bg-green-100 transition">
                            <Phone className="w-2.5 h-2.5" /> Call
                          </button>) : null; })()}
                        {item.leadId && (
                          <button onClick={() => { const lead = leads.find((l) => l.id === item.leadId); if (lead) sendTemplateEmail(lead, 'follow_up'); dismiss(item.id); }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-blue-600 bg-blue-50 dark:bg-blue-950/20 hover:bg-blue-100 transition">
                            <Mail className="w-2.5 h-2.5" /> Email
                          </button>
                        )}
                        {item.type === 'followup' && item.leadId && (
                          <button onClick={() => { const tomorrow = new Date(Date.now() + 864e5).toISOString().split('T')[0]; updateLead(item.leadId!, { next_action_date: tomorrow, follow_up_date: tomorrow }); dismiss(item.id); }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-amber-600 bg-amber-50 dark:bg-amber-950/20 hover:bg-amber-100 transition">
                            <Clock className="w-2.5 h-2.5" /> +1 Day
                          </button>
                        )}
                        <button onClick={() => dismiss(item.id)}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-muted-foreground hover:bg-muted transition ml-auto">
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
