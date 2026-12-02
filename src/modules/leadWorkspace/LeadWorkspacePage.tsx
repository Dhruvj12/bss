import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { CRM_STAGES, STAGE_COLORS, type CRMStage, type Lead, type Note, type MeetingType } from '@/types';
import { fmtCur, fmtDate, formatPhone, uid, todayISO, sum } from '@/utils';
import { toast } from 'sonner';
import { Req } from '@/components/shared/Req';
import { Card, EmptyState, Stat } from '@/components/shared/Page';
import { NotesField, MicButton } from '@/components/shared/NotesField';
import {
  ArrowLeft, ArrowRight, Star, Phone, Mail, MapPin, Edit3, Save, XCircle, Plus, Clock,
  Calendar, CalendarDays, FileText, CheckCircle, PhoneCall, Pin, Trash2, Send, Archive, ChevronRight,
} from 'lucide-react';
import { QuotationTab } from './QuotationTab';
import { OrdersTab } from './OrdersTab';
import { CollectionTab } from './CollectionTab';
import { OutstandingTab } from './OutstandingTab';
import { CorrespondenceTab } from './CorrespondenceTab';
import { sendTemplateEmail } from '@/utils/gmail';
import { showsQualification, isQualified, resolutionAdvances } from '@/services/stageGates';
import { EmailTemplatePicker } from '@/components/shared/EmailTemplatePicker';
import { ExportMenu } from '@/components/shared/ExportMenu';
import { Select } from '@/components/shared/Select';
import { PhoneInputIN, EmailInput } from '@/components/shared/PhoneEmailInputs';

// BANT lives in the Overview sidebar, so it has no tab of its own.
// Calls are recorded from the Overview, so there is no Calls tab either.
const ALL_TABS = [
  { key: 'overview', label: 'Overview', minStage: 0 },
  { key: 'timeline', label: 'Timeline', minStage: 0 },
  { key: 'meetings', label: 'Meetings', minStage: 1 },
  { key: 'correspondence', label: 'Correspondence', minStage: 1 },
  { key: 'quotations', label: 'Quotations', minStage: 2 },
  { key: 'orders', label: 'Orders', minStage: 3 },
  { key: 'collection', label: 'Collection', minStage: 4 },
  { key: 'outstanding', label: 'Outstanding', minStage: 4 },
  { key: 'notes', label: 'Notes', minStage: 0 },
];

/**
 * What the current stage is actually asking the salesperson to do, and the
 * tab that does it. The Overview leads with this so the next step is never
 * something the user has to work out from a wall of fields.
 */
const STAGE_STEP: Record<CRMStage, { do: string; why: string; tab?: string; cta?: string }> = {
  Lead: {
    do: 'Make contact and record what came of it',
    why: 'Recording a call files a note, updates the timeline and moves the resolution on.',
  },
  Prospect: {
    do: 'Meet them, or send what they asked for',
    why: 'Schedule a meeting or send a brochure, then record the outcome.',
    tab: 'meetings', cta: 'Go to meetings',
  },
  Approach: {
    do: 'Send a quotation',
    why: 'Prices come from the product master and can be changed on the quotation itself.',
    tab: 'quotations', cta: 'Go to quotations',
  },
  Negotiation: {
    do: 'Revise the quotation, or mark it accepted',
    why: 'Every revision is kept — the original is never overwritten.',
    tab: 'quotations', cta: 'Go to quotations',
  },
  Order: {
    do: 'Record the purchase order, then issue the sales order',
    why: 'The SO number is generated automatically once the PO is on file.',
    tab: 'orders', cta: 'Go to orders',
  },
  Collection: {
    do: 'Collect payment against the order',
    why: 'What is scheduled but unpaid becomes outstanding, and overdue once its date passes.',
    tab: 'collection', cta: 'Go to collection',
  },
};

/** The four BANT questions, asked as multiple choice. */
const BANT_FIELDS = [
  { key: 'bant_budget', label: 'Budget', options: ['Approved', 'Proposed', 'In Discovery', 'No Budget', 'Unknown'] },
  { key: 'bant_authority', label: 'Authority', options: ['Decision Maker', 'Influencer', 'Evaluator', 'Unknown'] },
  { key: 'bant_need', label: 'Need', options: ['Critical', 'High', 'Moderate', 'Low', 'Unknown'] },
  { key: 'bant_timeline', label: 'Timeline', options: ['Immediate', 'Short-Term', 'Long-Term', 'Exploring', 'Unknown'] },
] as const;

export function LeadWorkspacePage() {
  const { leadId } = useParams<{ leadId: string }>();
  const navigate = useNavigate();
  const { setActiveModule, setModalOpen } = useAppStore();
  const store = useDataStore();
  const { leads, resolutions, salespersons, products, sources, industries, regions, activities, notes, callLogs, updateLead, addActivity, addNote, deleteNote, togglePinNote, addCallLog, toggleFavorite, isFavorite } = store;

  // Read tab from URL query param (e.g. /crm/abc?tab=collection)
  const searchParams = new URLSearchParams(window.location.search);
  const urlTab = searchParams.get('tab');

  useEffect(() => { setActiveModule('lead workspace'); }, [setActiveModule]);
  useEffect(() => { if (urlTab) setTab(urlTab); }, [urlTab]);

  const lead = leads.find((l) => l.id === leadId);

  // Track recently viewed
  useEffect(() => {
    if (lead) {
      try {
        const { addRecentItem } = require('@/components/shared/RecentItems');
        addRecentItem({ id: lead.id, type: 'lead', label: lead.organization, path: `/crm/${lead.id}`, timestamp: new Date().toISOString() });
      } catch {
        const items = JSON.parse(localStorage.getItem('bss-recent-items') || '[]');
        const filtered = items.filter((i: any) => i.id !== lead.id);
        filtered.unshift({ id: lead.id, type: 'lead', label: lead.organization, path: `/crm/${lead.id}`, timestamp: new Date().toISOString() });
        localStorage.setItem('bss-recent-items', JSON.stringify(filtered.slice(0, 20)));
      }
    }
  }, [lead?.id]);
  const [tab, setTab] = useState(urlTab || 'overview');
  const [editing, setEditing] = useState(false);
  const [editFields, setEditFields] = useState<Partial<Lead>>({});
  const [noteText, setNoteText] = useState('');
  const [noteType, setNoteType] = useState<'internal' | 'customer'>('internal');
  // Recording a call: date → resolution → notes → Record.
  // `recording` opens the notes box, and is switched on the moment the user
  // touches the Last Called Date or picks a resolution.
  const [callDate, setCallDate] = useState(todayISO());
  const [callResId, setCallResId] = useState('');
  const [callNotes, setCallNotes] = useState('');
  const [recording, setRecording] = useState(false);
  const [editingAction, setEditingAction] = useState(false);
  const [actionDate, setActionDate] = useState('');
  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [mtgForm, setMtgForm] = useState({ date: '', time: '', type: 'New Prospect', location: '', purpose: '' });
  const [archiveStep, setArchiveStep] = useState<'confirm' | 'type' | null>(null);
  const [archiveTyped, setArchiveTyped] = useState('');
  const [showEmailPicker, setShowEmailPicker] = useState(false);

  if (!lead) return (
    <div className="text-center py-20">
      <h2 className="text-lg font-bold text-muted-foreground">Lead Not Found</h2>
      <button onClick={() => navigate('/crm')} className="mt-3 text-xs text-bss-red hover:underline">← Back to CRM</button>
    </div>
  );

  const l = lead;
  const td = todayISO();
  const si = CRM_STAGES.indexOf(l.stage);
  const stageRes = resolutions.filter((r) => r.stage === l.stage && r.is_active);
  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name || '—';
  const prodName = (id: string) => products.find((p) => p.id === id)?.name || id;
  const srcName = (id?: string) => sources.find((s) => s.id === id)?.name || '—';
  const indName = (id?: string) => industries.find((s) => s.id === id)?.name || '—';
  const regName = (id?: string) => regions.find((s) => s.id === id)?.name || '—';
  const allActivities = [...(l.activities || []), ...activities.filter((a) => a.lead_id === l.id)].sort((a, b) => b.created_at.localeCompare(a.created_at));

  /**
   * The whole lead on one sheet: who they are, then everything that has
   * happened to them. A salesperson handing a deal over, or a manager
   * reviewing one, wants the record — not the screen it lives on.
   */
  const exportPages = useMemo(() => [{
    name: (l.organization || 'Lead').slice(0, 28),
    sections: [
      { title: 'Lead', meta: [
        ['Organisation', l.organization],
        ['Deal', l.deal_name || ''],
        ['Contact', l.contact_name],
        ['Phone', l.contact_phone || ''],
        ['Email', l.contact_email || ''],
        ['Address', l.address || ''],
        ['Stage', l.deal_completed ? 'Deal Closed' : l.stage],
        ['Resolution', l.resolution_code || ''],
        ['Salesperson', spName(l.salesperson_id)],
        ['Source', srcName(l.source_id)],
        ['Industry', indName(l.industry_id)],
        ['Region', regName(l.region_id)],
        ['Customer Type', l.customer_type || ''],
        ['Created', fmtDate(l.created_at)],
        ['Exported', new Date().toLocaleString('en-IN')],
      ] as Array<[string, string | number]> },
      { title: 'Qualification', meta: showsQualification(l.stage) ? [
        ['Budget', l.bant_budget || 'Not answered'],
        ['Authority', l.bant_authority || 'Not answered'],
        ['Need', l.bant_need || 'Not answered'],
        ['Timeline', l.bant_timeline || 'Not answered'],
      ] as Array<[string, string | number]> : [] },
      {
        title: 'Quotations',
        columns: [
          { key: 'number', label: 'Quotation No' },
          { key: 'date', label: 'Date' },
          { key: 'revision', label: 'Revision' },
          { key: 'value', label: 'Value' },
          { key: 'status', label: 'Status' },
        ],
        rows: (l.quotations || []).map((q) => ({
          number: q.quotation_number, date: q.date, revision: q.revision,
          value: q.total, status: q.status,
        })),
      },
      {
        title: 'Payments',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'amount', label: 'Amount' },
          { key: 'mode', label: 'Mode' },
          { key: 'utr', label: 'UTR / Reference' },
        ],
        rows: (l.payments || []).map((pay: any) => ({
          date: pay.payment_date || pay.date, amount: pay.amount,
          mode: pay.payment_mode || '', utr: pay.reference_number || '',
        })),
      },
      {
        title: 'Timeline',
        columns: [
          { key: 'when', label: 'When' },
          { key: 'what', label: 'What Happened' },
        ],
        rows: allActivities.map((a) => ({
          when: new Date(a.created_at).toLocaleString('en-IN'),
          what: a.description,
        })),
      },
    ],
  }], [l, allActivities]);

  const leadNotes = notes.filter((n) => n.lead_id === l.id);
  const quotes = l.quotations || [];
  // A question counts as answered only when a real answer was chosen.
  const qualified = isQualified(l);
  const bantScore = [l.bant_budget, l.bant_authority, l.bant_need, l.bant_timeline]
    .filter((v) => v && v !== 'Unknown').length;
  const starred = isFavorite('lead', l.id);

  function saveEdits() { updateLead(l.id, editFields); setEditing(false); setEditFields({}); }

  function submitNote() {
    if (!noteText.trim()) return;
    addNote({ id: uid(), lead_id: l.id, type: noteType, content: noteText, is_pinned: false, created_by: '', created_by_name: 'Admin User', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    setNoteText('');
  }

  /**
   * Record a call. One action captures everything that happened:
   * the resolution moves on, a note is filed under "date — resolution",
   * the timeline gets an entry, and a call log is written so activity
   * targets count the call.
   */
  function recordCall() {
    const res = resolutions.find((r) => r.id === callResId);
    if (!res || !callDate) return;
    const stamp = new Date().toISOString();
    const title = `${fmtDate(callDate)} — ${res.code}`;

    // Resolution — advancing the stage where the resolution says so, and
    // where the work that stage is waiting on has actually been done.
    if (res.advances_stage && si < CRM_STAGES.length - 1) {
      const verdict = store.moveLeadStage(l.id, CRM_STAGES[si + 1], res);
      updateLead(l.id, { last_contact_date: callDate });
      if (!verdict.ok) {
        // The call is still recorded. The lead simply stays where it is,
        // and the salesperson is told exactly what would move it.
        toast.error(verdict.reason || 'This lead cannot move on yet.', {
          description: verdict.todo,
          duration: 9000,
          action: verdict.tab
            ? { label: 'Take Me There', onClick: () => setTab(verdict.tab!) }
            : undefined,
        });
      }
    } else {
      updateLead(l.id, { resolution_code: res.code, resolution_id: res.id, last_contact_date: callDate });
    }

    // Note — headed by the call date and resolution, with the notes beneath.
    addNote({
      id: uid(), lead_id: l.id, type: 'internal',
      title, call_date: callDate, resolution_code: res.code,
      content: callNotes.trim(),
      is_pinned: false, created_by: '', created_by_name: 'Admin User',
      created_at: stamp, updated_at: stamp,
    });

    // Timeline.
    addActivity({
      id: uid(), lead_id: l.id, entity_type: 'lead', entity_id: l.id,
      activity_type: 'call_made',
      description: `📞 ${title}${callNotes.trim() ? ' — ' + callNotes.trim() : ''}`,
      created_by: '', created_at: stamp,
    });

    // Call log — keeps phone-call actuals accurate in Meeting Targets.
    addCallLog({
      id: uid(), lead_id: l.id, direction: 'outgoing',
      contact_name: l.contact_name, phone: l.contact_phone || '',
      outcome: res.code, notes: callNotes.trim(),
      created_by: '', created_at: new Date(callDate).toISOString(),
    });

    cancelRecording();
    toast.success(`Call recorded — ${res.code}`);
  }

  /** Collapse the notes box and clear whatever was half-entered. */
  function cancelRecording() {
    setCallResId(''); setCallNotes(''); setCallDate(todayISO()); setRecording(false);
  }

  const inp = "w-full px-2.5 py-2 rounded-md border border-ink-soft text-[12px] bg-card focus:outline-none focus:ring-1 focus:ring-bss-red/30 transition";
  const lbl = "block text-[10.5px] text-muted-foreground uppercase tracking-wider font-medium mb-1";

  const overdue = !!(l.next_action_date && l.next_action_date <= td);

  return (
    <div className="page-column">
      {/* ── Who this is ── */}
      <div className="mb-5">
        <button onClick={() => navigate('/crm')} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors mb-2">
          <ArrowLeft className="w-3 h-3" /> Pipeline
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[19px] font-bold tracking-tight leading-tight">{l.organization}</h1>
              {(l as any).deal_name && <span className="text-[12px] text-muted-foreground">· {(l as any).deal_name}</span>}
              <button onClick={() => toggleFavorite('lead', l.id, l.organization)}
                className={starred ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'}>
                <Star className="w-3.5 h-3.5" fill={starred ? 'currentColor' : 'none'} />
              </button>
            </div>
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1.5 text-[11.5px] text-muted-foreground">
              <span>{l.contact_name}{l.department ? ` · ${l.department}` : ''}</span>
              {l.contact_phone && <a href={`tel:+91${l.contact_phone}`} className="flex items-center gap-1 hover:text-foreground transition-colors"><Phone className="w-3 h-3" />{formatPhone(l.contact_phone)}</a>}
              {l.contact_email && <a href={`mailto:${l.contact_email}`} className="flex items-center gap-1 hover:text-foreground transition-colors"><Mail className="w-3 h-3" />{l.contact_email}</a>}
              {l.address && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{l.address}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={() => setModalOpen('meeting')} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"><Calendar className="w-3.5 h-3.5" /> Meeting</button>
            <button onClick={() => setShowEmailPicker(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"><Send className="w-3.5 h-3.5" /> Email</button>
            <ExportMenu title={l.organization} pages={exportPages} />
            <button onClick={() => setArchiveStep('confirm')} title="Archive Lead" className="p-1.5 rounded-md text-muted-foreground hover:bg-muted hover:text-bss-red transition-colors"><Archive className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>

      {/* ── Where it has reached ── */}
      <div className="flex items-center gap-2 mb-4">
        {CRM_STAGES.map((st, i) => (
          <div key={st} className="flex-1">
            <div className="h-[3px] rounded-full transition-colors"
              style={{ background: i <= si ? STAGE_COLORS[st] : 'rgb(229 229 229 / 0.7)' }} />
            <div className={`text-[10px] mt-1.5 ${i === si ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
              {st}
            </div>
          </div>
        ))}
      </div>

      {/* ── One card: what this stage is asking, and what was agreed next ──
          These used to be three separate cards stacked above the tabs. */}
      <Card className="mb-4">
        <div className="flex items-start gap-3 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="text-[10.5px] uppercase tracking-wider text-muted-foreground font-medium">
              {l.stage} · next step
            </div>
            <div className="text-[13.5px] font-medium mt-1">{STAGE_STEP[l.stage].do}</div>
            <div className="text-[11.5px] text-muted-foreground mt-1">{STAGE_STEP[l.stage].why}</div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {STAGE_STEP[l.stage].tab && (
              <button
                onClick={() => setTab(STAGE_STEP[l.stage].tab!)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
              >
                {STAGE_STEP[l.stage].cta} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => setRecording((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold transition-colors ${
                STAGE_STEP[l.stage].tab
                  ? 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  : 'bg-bss-red text-white hover:bg-red-700'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5" /> Record A Call
            </button>
          </div>
        </div>

        {/* When to come back to this lead. A follow-up is a date and nothing
            more — there is no action to name any longer. */}
        <div className="mt-4 pt-4 border-t border-ink-soft/60">
          {editingAction ? (
            <div className="flex gap-2 flex-wrap items-center">
              <span className="text-[12.5px] font-medium">Follow Up On</span>
              <input type="date" value={actionDate} onChange={(e) => setActionDate(e.target.value)} className={`${inp} w-auto`} autoFocus />
              <button onClick={() => { updateLead(l.id, { next_action_date: actionDate || undefined, follow_up_date: actionDate || undefined }); setEditingAction(false); }} className="px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors">Save</button>
              <button onClick={() => setEditingAction(false)} className="px-3 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted transition-colors">Cancel</button>
            </div>
          ) : (
            <button
              className="flex items-center gap-3 w-full text-left"
              onClick={() => { setActionDate(l.next_action_date || l.follow_up_date || ''); setEditingAction(true); }}
            >
              <CalendarDays className={`w-3.5 h-3.5 flex-shrink-0 ${overdue ? 'text-bss-red' : 'text-muted-foreground'}`} />
              <span className={`text-[12.5px] flex-1 min-w-0 truncate ${overdue ? 'text-bss-red font-medium' : ''}`}>
                {(l.next_action_date || l.follow_up_date)
                  ? `${overdue ? 'Follow-Up Overdue · ' : 'Follow Up On '}${fmtDate(l.next_action_date || l.follow_up_date)}`
                  : <span className="text-muted-foreground">Set A Follow-Up Date</span>}
              </span>
            </button>
          )}
        </div>

        {/* Recording a call stays out of the way until it is asked for. */}
        {recording && (
          <div className="mt-4 pt-4 border-t border-ink-soft/60">
            <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4">
              <div>
                <label className={lbl}>Date Called <Req /></label>
                <input type="date" value={callDate} className={inp}
                  onChange={(e) => setCallDate(e.target.value)} />
              </div>
              <div>
                <label className={lbl}>What Came Of It <Req /></label>
                <div className="flex gap-1.5 flex-wrap">
                  {stageRes.map((r) => {
                    // Only promise a move the gate will actually allow. A
                    // resolution that is recorded but does not carry the deal
                    // on should not be labelled as though it does.
                    const nextStage = r.advances_stage
                      && resolutionAdvances(l.stage, r.name)
                      && si < CRM_STAGES.length - 1
                      ? CRM_STAGES[si + 1] : null;
                    return (
                      <button key={r.id} onClick={() => setCallResId(callResId === r.id ? '' : r.id)}
                        className={`text-[11px] px-2.5 py-1.5 rounded-md border transition-colors ${
                          callResId === r.id
                            ? 'bg-bss-red text-white border-bss-red font-semibold'
                            : l.resolution_code === r.code
                              ? 'border-bss-red/40 text-bss-red font-medium'
                              : 'border-ink-soft text-muted-foreground hover:text-foreground hover:border-gray-300 dark:hover:border-gray-600'}`}>
                        {r.name}
                        {nextStage && <span className="ml-1 opacity-60">→ {nextStage}</span>}
                      </button>
                    );
                  })}
                  {stageRes.length === 0 && <span className="text-[11.5px] text-muted-foreground">No resolutions configured for this stage.</span>}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <NotesField
                label="Call Notes"
                value={callNotes}
                onChange={setCallNotes}
                rows={3}
                className={inp}
                placeholder="What was discussed — type or dictate"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap mt-3">
              <button onClick={recordCall} disabled={!callDate || !callResId}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition-colors">
                <CheckCircle className="w-3.5 h-3.5" /> Record
              </button>
              <button onClick={cancelRecording}
                className="px-3 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted transition-colors">
                Cancel
              </button>
              <span className="text-[11px] text-muted-foreground">
                {!callResId ? 'Pick an outcome to record this call.' : `Filed as ${fmtDate(callDate)} — ${resolutions.find((r) => r.id === callResId)?.code}`}
              </span>
            </div>
          </div>
        )}
      </Card>

      {/* Tabs — only the ones this stage has reached */}
      {(() => {
        const TABS = ALL_TABS.filter((t) => t.minStage <= si);
        return (
          <div className="flex border-b border-ink-soft mb-4 overflow-x-auto">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className={`px-3.5 py-2.5 text-[12px] border-b-2 -mb-px whitespace-nowrap transition-colors ${tab === t.key ? 'text-bss-red border-bss-red font-semibold' : 'font-medium text-muted-foreground border-transparent hover:text-foreground'}`}>
                {t.label}
                {t.key === 'notes' && leadNotes.length > 0 && <span className="ml-1.5 text-muted-foreground">{leadNotes.length}</span>}
                {t.key === 'quotations' && quotes.length > 0 && <span className="ml-1.5 text-muted-foreground">{quotes.length}</span>}
              </button>
            ))}
          </div>
        );
      })()}

      {/* ─── OVERVIEW ─────────────────────────────────────── */}
      {/* One column, and almost all of it folded away. What the salesperson
          needs at a glance is the money and the qualification score; the
          fields behind them are one click away when they are wanted. */}
      {tab === 'overview' && (
        <div className="space-y-4">
          {/* What it is worth so far — shown only once there is money on it */}
          {(l.purchase_order || (l.payments && l.payments.length > 0) || quotes.length > 0) && (
            <Card>
              <div className="flex flex-wrap gap-x-10 gap-y-4">
                {quotes.length > 0 && (
                  <Stat
                    label="Quoted"
                    value={fmtCur(Math.max(...quotes.map((q) => q.total)))}
                    sub={`${quotes.length} quotation${quotes.length === 1 ? '' : 's'}${quotes.some((q) => q.status === 'Accepted') ? ' · accepted' : ''}`}
                  />
                )}
                {l.purchase_order && (
                  <Stat label="Order Value" value={fmtCur(l.purchase_order.value)} sub={l.purchase_order.po_number} />
                )}
                {l.payments && l.payments.length > 0 && (
                  <Stat label="Received" value={fmtCur(sum(l.payments, (p) => p.amount))} tone="positive" />
                )}
                {l.purchase_order && (
                  <Stat
                    label="Balance"
                    value={fmtCur((l.purchase_order.value || 0) - sum(l.payments || [], (p) => p.amount))}
                  />
                )}
              </div>
            </Card>
          )}

          {/*
            Qualification. Not asked at Lead stage — the enquiry has not been
            spoken to yet, so there is nothing honest to answer with. From
            Prospect onwards it sits here under the lead's details, open until
            it is finished, because it is what the next stage is waiting on.
          */}
          {showsQualification(l.stage) && (
          <Card className={qualified ? undefined : 'border-bss-red'}>
            <details className="group" open={!qualified}>
              <summary className="flex items-center gap-2 cursor-pointer list-none flex-wrap">
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground transition-transform group-open:rotate-90 flex-shrink-0" />
                <span className="text-[13px] font-semibold tracking-tight">Qualification</span>
                <span className="text-[11.5px] text-muted-foreground">{bantScore} of 4 answered</span>
                {l.stage === 'Prospect' && !qualified && (
                  <span className="text-[11px] font-bold text-bss-red">
                    Required before Approach
                  </span>
                )}
                <div className="ml-auto w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${qualified ? 'bg-green-600' : 'bg-bss-red'}`}
                    style={{ width: `${bantScore * 25}%` }}
                  />
                </div>
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 pt-4 border-t border-ink-soft/60">
                {BANT_FIELDS.map(({ key, label, options }) => {
                  const val = (l as any)[key] || '';
                  return (
                    <div key={key}>
                      <label className={lbl}>{label}</label>
                      <Select value={typeof val === 'string' ? val : ''}
                        onChange={(e) => {
                          updateLead(l.id, { [key]: e.target.value } as any);
                          addActivity({ id: uid(), lead_id: l.id, entity_type: 'lead', entity_id: l.id, activity_type: 'bant_updated', description: `BANT ${label} → ${e.target.value}`, created_by: '', created_at: new Date().toISOString() });
                        }}
                        className={inp}>
                        <option value="">Not Answered</option>
                        {options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </Select>
                    </div>
                  );
                })}
              </div>
            </details>
          </Card>
          )}

          {/* Everything about the lead itself, folded away */}
          <Card>
            <details className="group">
              <summary className="flex items-center gap-2 cursor-pointer list-none">
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground transition-transform group-open:rotate-90 flex-shrink-0" />
                <span className="text-[13px] font-semibold tracking-tight">Lead Details</span>
                <span className="text-[11.5px] text-muted-foreground truncate">
                  {[l.contact_name, spName(l.salesperson_id), l.department].filter(Boolean).join(' · ')}
                </span>
                <button
                  onClick={(e) => { e.preventDefault(); const { setModalOpen, setEditLeadId } = useAppStore.getState(); setEditLeadId(l.id); setModalOpen('lead'); }}
                  className="ml-auto text-[11.5px] font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 flex-shrink-0 transition-colors"
                >
                  <Edit3 className="w-3 h-3" /> Edit
                </button>
              </summary>

              <div className="mt-4 pt-4 border-t border-ink-soft/60">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-4">
                  {/* Stage-progressive fields: early stages show less, later stages reveal more */}
                  {[
                    ['Organization', l.organization],
                    ['Contact', l.contact_name],
                    ['Phone', l.contact_phone ? formatPhone(l.contact_phone) : '—'],
                    ['Email', l.contact_email || '—'],
                    ['Department', l.department],
                    ['Salesperson', spName(l.salesperson_id)],
                    ...(si >= 1 ? [['Source', srcName(l.source_id)], ['Industry', indName(l.industry_id)], ['Region', regName(l.region_id)]] : []),
                    ...(si >= 2 ? [['Referred By', l.referred_by]] : []),
                    ['Follow-up', fmtDate(l.follow_up_date)],
                    ['Last Contact', fmtDate(l.last_contact_date)],
                    ...(si >= 3 ? [['Address', l.address], ['Created', fmtDate(l.created_at)]] : []),
                  ].map(([k, v]) => (
                    <div key={k as string}>
                      <div className={lbl}>{k}</div>
                      <div className="text-[12.5px]">{v || <span className="text-muted-foreground">—</span>}</div>
                    </div>
                  ))}
                </div>

                {/* Products / services interested in */}
                {l.product_ids && l.product_ids.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-ink-soft/60">
                    <div className={lbl}>Products / Services Interested In</div>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {l.product_ids.map((pid) => {
                        const p = products.find((x) => x.id === pid);
                        return p ? (
                          <span key={pid} className="px-2 py-0.5 rounded-md bg-muted text-[11.5px]">{p.name}</span>
                        ) : null;
                      })}
                    </div>
                  </div>
                )}

                {/* Other people at this organisation */}
                <details className="mt-4 pt-4 border-t border-ink-soft/60 group/contacts">
                  <summary className="flex items-center gap-1.5 cursor-pointer list-none text-[11.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-open/contacts:rotate-90" />
                    Other contacts{(l.contacts || []).length > 0 ? ` (${(l.contacts || []).length})` : ''}
                  </summary>
                  <div className="mt-3 space-y-1.5">
                    {(l.contacts || []).map((c, ci) => (
                      /* Four fields in a row only once there is room for
                         four fields; below that they stack rather than
                         crush into each other. */
                      <div key={c.id} className="grid gap-2 items-start grid-cols-1 sm:grid-cols-2 xl:grid-cols-[3fr_2fr_2.4fr_2.4fr_auto] pb-2 sm:pb-0 border-b border-ink-soft/40 sm:border-0 last:border-0">
                        <input value={c.name} onChange={(e) => { const contacts = [...(l.contacts || [])]; contacts[ci] = { ...c, name: e.target.value }; updateLead(l.id, { contacts }); }} placeholder="Name" className={`${inp} min-w-0`} />
                        <input value={c.designation || ''} onChange={(e) => { const contacts = [...(l.contacts || [])]; contacts[ci] = { ...c, designation: e.target.value }; updateLead(l.id, { contacts }); }} placeholder="Designation" className={`${inp} min-w-0`} />
                        <PhoneInputIN value={c.phone || ''} onChange={(v) => { const contacts = [...(l.contacts || [])]; contacts[ci] = { ...c, phone: v }; updateLead(l.id, { contacts }); }} />
                        <EmailInput value={c.email || ''} onChange={(v) => { const contacts = [...(l.contacts || [])]; contacts[ci] = { ...c, email: v }; updateLead(l.id, { contacts }); }} />
                        <button onClick={() => { const contacts = (l.contacts || []).filter((_, i) => i !== ci); updateLead(l.id, { contacts }); }} className="text-muted-foreground hover:text-bss-red flex-shrink-0 transition-colors justify-self-start xl:self-center" title="Remove Contact"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                    <button onClick={() => {
                      const contacts = [...(l.contacts || []), { id: uid(), name: '', designation: '', phone: '', email: '', is_primary: false }];
                      updateLead(l.id, { contacts });
                    }} className="text-[11.5px] font-medium text-muted-foreground hover:text-foreground transition-colors">
                      + Add a contact
                    </button>
                  </div>
                </details>

                {/* The lead's own notes, dictated or typed */}
                <div className="mt-4 pt-4 border-t border-ink-soft/60">
                  <NotesField
                    label="Notes"
                    value={editFields.notes ?? l.notes ?? ''}
                    onChange={(v) => setEditFields((p) => ({ ...p, notes: v }))}
                    rows={3}
                    className={inp}
                    placeholder="Anything worth remembering — type or dictate"
                  />
                  {(editFields.notes ?? l.notes ?? '') !== (l.notes ?? '') && (
                    <div className="flex gap-2 mt-2">
                      <button onClick={saveEdits} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors">
                        <Save className="w-3 h-3" /> Save Notes
                      </button>
                      <button onClick={() => setEditFields({})} className="px-3 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted transition-colors">
                        Discard
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </details>
          </Card>
        </div>
      )}

      {/* ─── TIMELINE ─────────────────────────────────────── */}
      {tab === 'timeline' && (
        <Card>
          {allActivities.length === 0 && <EmptyState title="Nothing Has Happened Yet" hint="Calls, meetings, quotes and payments all appear here as they are recorded." />}
          {allActivities.map((a, i) => {
            const icon = a.activity_type.includes('call') ? <PhoneCall className="w-3 h-3" /> : a.activity_type.includes('email') || a.activity_type.includes('brochure') || a.activity_type.includes('proposal') ? <Mail className="w-3 h-3" /> : a.activity_type.includes('meeting') ? <Calendar className="w-3 h-3" /> : a.activity_type.includes('quote') ? <FileText className="w-3 h-3" /> : a.activity_type.includes('payment') ? <CheckCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />;
            return (
              <div key={a.id} className="flex gap-3 mb-1">
                <div className="flex flex-col items-center w-6 pt-1">
                  <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-muted-foreground flex-shrink-0">{icon}</div>
                  {i < allActivities.length - 1 && <div className="w-px flex-1 bg-border mt-1" />}
                </div>
                <div className="flex-1 pb-4">
                  <div className="text-[12.5px] font-medium capitalize">{a.activity_type.replace(/_/g, ' ')}</div>
                  <div className="text-[11.5px] text-muted-foreground mt-0.5">{a.description}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{fmtDate(a.created_at)}</div>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* ─── MEETINGS ─────────────────────────────────────── */}
      {tab === 'meetings' && (
        <div className="">
          {/* Inline meeting creation */}
          {showMeetingForm ? (
            <Card title="Schedule A Meeting" className="mb-4">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div><label className={lbl}>Date <Req /></label><input type="date" value={mtgForm.date} onChange={(e) => setMtgForm((p) => ({ ...p, date: e.target.value }))} className={inp} /></div>
                <div><label className={lbl}>Time</label><input type="time" value={mtgForm.time} onChange={(e) => setMtgForm((p) => ({ ...p, time: e.target.value }))} className={inp} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-4">
                {/* Type is the customer segment — that is what Meeting Targets counts.
                    Follow-up, Demo and the like belong in Purpose below. */}
                <div><label className={lbl}>Type <Req /></label>
                  <Select value={mtgForm.type} onChange={(e) => setMtgForm((p) => ({ ...p, type: e.target.value }))} className={inp}>
                    <option>New Prospect</option><option>Existing Customer</option><option>Channel Partner</option>
                  </Select></div>
                <div><label className={lbl}>Location</label><input value={mtgForm.location} onChange={(e) => setMtgForm((p) => ({ ...p, location: e.target.value }))} className={inp} placeholder="Where?" /></div>
              </div>
              <div className="mb-4"><label className={lbl}>Purpose</label><input value={mtgForm.purpose} onChange={(e) => setMtgForm((p) => ({ ...p, purpose: e.target.value }))} className={inp} placeholder="What is the meeting about?" /></div>
              <div className="flex gap-2">
                <button disabled={!mtgForm.date} onClick={() => {
                  store.addMeeting({ id: uid(), lead_id: l.id, customer_name: l.organization, contact_person: l.contact_name, salesperson_id: l.salesperson_id, date: mtgForm.date, time: mtgForm.time, meeting_type: mtgForm.type as MeetingType, location: mtgForm.location, purpose: mtgForm.purpose, status: 'Scheduled', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
                  addActivity({ id: uid(), lead_id: l.id, entity_type: 'lead', entity_id: l.id, activity_type: 'meeting_scheduled', description: `📅 Meeting scheduled — ${mtgForm.type} on ${fmtDate(mtgForm.date)}`, created_by: '', created_at: new Date().toISOString() });
                  updateLead(l.id, { next_action_date: mtgForm.date, follow_up_date: mtgForm.date });
                  setShowMeetingForm(false); setMtgForm({ date: '', time: '', type: 'New Prospect', location: '', purpose: '' });
                }} className="px-3.5 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition-colors">Schedule</button>
                <button onClick={() => setShowMeetingForm(false)} className="px-3 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted transition-colors">Cancel</button>
              </div>
            </Card>
          ) : (
            <div className="flex justify-end mb-3">
              <button onClick={() => setShowMeetingForm(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"><Plus className="w-3.5 h-3.5" /> Schedule A Meeting</button>
            </div>
          )}
          {(() => {
            const globalMtgs = store.meetings.filter((m) => m.customer_name === l.organization || m.lead_id === l.id);
            const embeddedMtgs = (l.meetings || []).filter((m) => !globalMtgs.some((g) => g.id === m.id));
            const allMtgs = [...globalMtgs, ...embeddedMtgs].sort((a, b) => b.date.localeCompare(a.date));
            if (allMtgs.length === 0) return <Card><EmptyState title="No Meetings Yet" hint="Schedule one and it appears here, with a place to record how it went." /></Card>;
            return allMtgs.map((m) => (
              <Card key={m.id} className="mb-2.5">
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium">{m.meeting_type}</div>
                    <div className="text-[11.5px] text-muted-foreground mt-0.5">{m.contact_person}{m.location ? ` · ${m.location}` : ''}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-[11.5px] text-muted-foreground">{fmtDate(m.date)}{m.time ? ` · ${m.time}` : ''}</div>
                    <span className={`text-[11px] ${m.status === 'Completed' ? 'text-green-600 dark:text-green-400' : m.status === 'Cancelled' ? 'text-muted-foreground' : 'text-amber-600 dark:text-amber-500'}`}>{m.status}</span>
                  </div>
                </div>
                {m.purpose && <div className="text-[11.5px] text-muted-foreground mt-2">{m.purpose}</div>}
                {m.outcome && <div className="text-[11.5px] mt-2 pt-2 border-t border-ink-soft/60"><span className="text-muted-foreground">Outcome · </span>{m.outcome}</div>}
                                {m.status === 'Scheduled' && m.date <= td && <MeetingOutcome meetingId={m.id} lead={l} store={store} />}
              </Card>
            ));
          })()}
        </div>
      )}

      {/* ─── QUOTATIONS ───────────────────────────────────── */}
      {tab === 'quotations' && (
        <div className="">
          <QuotationTab lead={l} />
        </div>
      )}

      {/* ─── ORDERS ───────────────────────────────────────── */}
      {tab === 'orders' && (
        <div className="">
          <OrdersTab lead={l} />
        </div>
      )}

      {/* ─── COLLECTION ───────────────────────────────────── */}
      {tab === 'collection' && (
        <div className="">
          <CollectionTab lead={l} />
        </div>
      )}

      {/* ─── OUTSTANDING ──────────────────────────────────── */}
      {tab === 'outstanding' && (
        <div className="">
          <OutstandingTab lead={l} />
        </div>
      )}

      {/* ─── NOTES ─────────────────────────────────────────── */}
      {tab === 'notes' && (
        <div className="">
          {/* Add note */}
          <Card className="mb-4">
            <NotesField
              value={noteText}
              onChange={setNoteText}
              rows={3}
              placeholder="Write A Note, Or Dictate One"
              className={`${inp} mb-3`}
            />
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={submitNote} disabled={!noteText.trim()} className="px-3.5 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition-colors">Add Note</button>
              <div className="flex gap-1 ml-auto">
                {(['internal', 'customer'] as const).map((t) => (
                  <button key={t} onClick={() => setNoteType(t)}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] capitalize transition-colors ${noteType === t ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </Card>
          {/* Pinned */}
          {leadNotes.filter((n) => n.is_pinned).map((n) => (
            <NoteCard key={n.id} note={n} onDelete={() => deleteNote(n.id)} onPin={() => togglePinNote(n.id)} />
          ))}
          {/* Rest */}
          {leadNotes.filter((n) => !n.is_pinned).map((n) => (
            <NoteCard key={n.id} note={n} onDelete={() => deleteNote(n.id)} onPin={() => togglePinNote(n.id)} />
          ))}
          {leadNotes.length === 0 && <Card><EmptyState title="No Notes Yet" hint="Anything worth remembering about this lead goes here." /></Card>}
        </div>
      )}

      {/* ─── CORRESPONDENCE ────────────────────────────────── */}
      {tab === 'correspondence' && (
        <div className="">
          <CorrespondenceTab lead={l} />
        </div>
      )}

      {showEmailPicker && <EmailTemplatePicker lead={l} onClose={() => setShowEmailPicker(false)} />}
      {/* Archive Confirmation */}
      {archiveStep && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => { setArchiveStep(null); setArchiveTyped(''); }}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(400px,95%)] shadow-2xl p-5">
            {archiveStep === 'confirm' && (
              <>
                <h3 className="text-sm font-bold mb-2">Archive Lead</h3>
                <p className="text-xs text-muted-foreground mb-4">Do you really want to archive <strong className="text-foreground">{l.organization}</strong>?</p>
                <div className="flex justify-end gap-2">
                  <button onClick={() => { setArchiveStep(null); }} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">No</button>
                  <button onClick={() => { setArchiveStep('type'); setArchiveTyped(''); }} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700">Yes, Archive</button>
                </div>
              </>
            )}
            {archiveStep === 'type' && (
              <>
                <h3 className="text-sm font-bold mb-2">Confirm Archive</h3>
                <p className="text-xs text-muted-foreground mb-2">Type "<strong className="text-foreground">{l.organization}</strong>" to confirm.</p>
                <input value={archiveTyped} onChange={(e) => setArchiveTyped(e.target.value)} className={inp} placeholder={l.organization} autoFocus />
                <div className="flex justify-end gap-2 mt-3">
                  <button onClick={() => { setArchiveStep(null); setArchiveTyped(''); }} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
                  <button disabled={archiveTyped !== l.organization} onClick={() => { store.archiveLead(l.id); navigate('/leads'); }} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-30">Archive</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
function MeetingOutcome({ meetingId, lead, store }: { meetingId: string; lead: Lead; store: any }) {
  const [step, setStep] = useState<'ask' | 'yes' | 'no' | null>(null);
  const [form, setForm] = useState({ summary: '', requirements: '', competitor: '', decision_maker: '', products: '', resolution: '', next_followup: '' });
  const [reason, setReason] = useState('');
  const [rsDate, setRsDate] = useState('');
  const inp = "w-full px-2 py-[6px] rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30";
  const lbl = "block text-[10px] font-semibold text-foreground mb-0.5";
  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  function markAs(status: string, note?: string) {
    store.updateMeeting(meetingId, { status, outcome: note });
    store.addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'meeting_done', description: `📅 Meeting ${status.toLowerCase()}${note ? ' — ' + note.slice(0, 80) : ''}`, created_by: '', created_at: new Date().toISOString() });
  }

  if (step === null) {
    return (
      <div className="mt-2 pt-2 border-t border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/10 -mx-3 -mb-3 px-3 py-2.5 rounded-b-lg">
        <div className="text-[11px] font-bold text-amber-700 dark:text-amber-400 mb-2">Did you attend this meeting?</div>
        <div className="flex gap-1.5 flex-wrap">
          <button onClick={() => setStep('yes')} className="px-2.5 py-1 rounded-md text-[10px] font-semibold bg-green-600 text-white hover:bg-green-700">Yes</button>
          <button onClick={() => setStep('no')} className="px-2.5 py-1 rounded-md text-[10px] font-semibold bg-red-50 dark:bg-red-950/20 text-bss-red border border-red-200 dark:border-red-800 hover:bg-red-100">No</button>
          <button onClick={() => markAs('Customer N/A', 'Customer not available')} className="px-2.5 py-1 rounded-md text-[10px] font-semibold border border-border hover:bg-muted">Customer N/A</button>
          <button onClick={() => markAs('Postponed', 'Postponed by customer')} className="px-2.5 py-1 rounded-md text-[10px] font-semibold border border-border hover:bg-muted">Postponed</button>
          <button onClick={() => markAs('Cancelled')} className="px-2.5 py-1 rounded-md text-[10px] font-semibold border border-border hover:bg-muted text-muted-foreground">Cancel</button>
        </div>
      </div>
    );
  }

  if (step === 'yes') {
    return (
      <div className="mt-2 pt-2 border-t border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/10 -mx-3 -mb-3 px-3 py-2.5 rounded-b-lg">
        <div className="text-[10px] font-bold text-green-700 dark:text-green-400 mb-2">Meeting Outcome</div>
        <div className="space-y-2">
          <div>
            <div className="flex items-center justify-between">
              <label className={lbl}>Discussion Summary <Req /></label>
              <MicButton value={form.summary} onChange={(v) => set('summary', v)} />
            </div>
            <textarea value={form.summary} onChange={(e) => set('summary', e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Key points discussed — type or dictate" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className={lbl}>Requirements</label><input value={form.requirements} onChange={(e) => set('requirements', e.target.value)} className={inp} placeholder="Client needs..." /></div>
            <div><label className={lbl}>Competitor</label><input value={form.competitor} onChange={(e) => set('competitor', e.target.value)} className={inp} placeholder="Competition..." /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className={lbl}>Decision Maker</label><input value={form.decision_maker} onChange={(e) => set('decision_maker', e.target.value)} className={inp} placeholder="Who decides?" /></div>
            <div><label className={lbl}>Products Discussed</label><input value={form.products} onChange={(e) => set('products', e.target.value)} className={inp} placeholder="Products..." /></div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className={lbl}>Resolution</label><input value={form.resolution} onChange={(e) => set('resolution', e.target.value)} className={inp} placeholder="Outcome..." /></div>
            <div><label className={lbl}>Next Follow-Up</label><input type="date" value={form.next_followup} onChange={(e) => set('next_followup', e.target.value)} className={inp} /></div>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button onClick={() => setStep(null)} className="px-2 py-1 rounded text-[10px] font-semibold border border-border hover:bg-muted">Back</button>
          <button disabled={!form.summary.trim()} onClick={() => {
            const outcomeText = [form.summary, form.requirements && `Req: ${form.requirements}`, form.competitor && `Competitor: ${form.competitor}`, form.decision_maker && `DM: ${form.decision_maker}`, form.resolution && `Resolution: ${form.resolution}`].filter(Boolean).join(' | ');
            store.updateMeeting(meetingId, { status: 'Completed', outcome: outcomeText });
            store.addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'meeting_done', description: `📅 Meeting completed — ${form.summary.slice(0, 100)}`, created_by: '', created_at: new Date().toISOString() });
            const nfDate = form.next_followup || new Date(Date.now() + 2 * 864e5).toISOString().split('T')[0];
            store.updateLead(lead.id, { last_contact_date: todayISO(), next_action_date: nfDate, follow_up_date: nfDate });
            setStep(null);
          }} className="px-3 py-1 rounded text-[10px] font-semibold bg-green-600 text-white hover:bg-green-700 disabled:opacity-40">Save Outcome</button>
        </div>
      </div>
    );
  }

  if (step === 'no') {
    return (
      <div className="mt-2 pt-2 border-t border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/10 -mx-3 -mb-3 px-3 py-2.5 rounded-b-lg">
        <div>
          <div className="flex items-center justify-between">
            <label className={lbl}>Reason <Req /></label>
            <MicButton value={reason} onChange={setReason} />
          </div>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Why not attended — type or dictate" autoFocus />
        </div>
        <div className="mt-2"><label className={lbl}>Reschedule To</label><input type="date" value={rsDate} onChange={(e) => setRsDate(e.target.value)} className={inp} /></div>
        <div className="flex gap-2 mt-2">
          <button onClick={() => setStep(null)} className="px-2 py-1 rounded text-[10px] font-semibold border border-border hover:bg-muted">Back</button>
          <button disabled={!reason.trim()} onClick={() => {
            store.updateMeeting(meetingId, { status: rsDate ? 'Rescheduled' : 'Not Attended', outcome: `Not attended: ${reason}` });
            store.addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'meeting_missed', description: `❌ Not attended — ${reason}${rsDate ? ` · Rescheduled ${fmtDate(rsDate)}` : ''}`, created_by: '', created_at: new Date().toISOString() });
            if (rsDate) store.updateLead(lead.id, { next_action_date: rsDate, follow_up_date: rsDate });
            setStep(null);
          }} className="px-3 py-1 rounded text-[10px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Submit</button>
        </div>
      </div>
    );
  }
  return null;
}

function NoteCard({ note, onDelete, onPin }: { note: Note; onDelete: () => void; onPin: () => void }) {
  return (
    <div className={`bg-card rounded-xl border p-4 mb-2.5 ${note.is_pinned ? 'border-amber-300/70 dark:border-amber-800/60' : 'border-ink-soft'}`}>
      <div className="flex justify-between items-start gap-3">
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          {note.call_date && <span className="inline-flex items-center gap-1"><PhoneCall className="w-3 h-3" /> Call</span>}
          <span className="capitalize">{note.type}</span>
          {note.is_pinned && <Pin className="w-3 h-3 text-amber-500" />}
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button onClick={onPin} title={note.is_pinned ? 'Unpin' : 'Pin'} className="text-muted-foreground hover:text-amber-500 transition-colors"><Pin className="w-3.5 h-3.5" /></button>
          <button onClick={onDelete} title="Delete" className="text-muted-foreground hover:text-bss-red transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
        </div>
      </div>
      {/* Call records are headed by "date — resolution", with the notes beneath */}
      {note.title && <div className="text-[12.5px] font-medium mt-2">{note.title}</div>}
      {note.content
        ? <div className={`text-[12.5px] whitespace-pre-wrap ${note.title ? 'mt-1 text-muted-foreground' : 'mt-2'}`}>{note.content}</div>
        : note.title && <div className="text-[11.5px] text-muted-foreground mt-1">No notes recorded for this call.</div>}
      <div className="text-[11px] text-muted-foreground mt-2">{note.created_by_name} · {fmtDate(note.created_at)}</div>
    </div>
  );
}
