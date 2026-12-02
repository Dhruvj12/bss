import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader } from '@/components/shared/Page';
import { Select } from '@/components/shared/Select';
import { MicButton } from '@/components/shared/NotesField';
import { Confirm } from '@/components/shared/Confirm';
import { fmtDate, todayISO, uid } from '@/utils';
import { MEETING_TYPES } from '@/constants';
import { STAGE_COLORS } from '@/types';
import type { Meeting } from '@/types';
import { localDate } from '@/services/meetingWatch';
import {
  ChevronLeft, ChevronRight, Plus, X, CalendarDays, ArrowRight, Clock, MapPin, Trash2,
} from 'lucide-react';

/**
 * FOLLOW-UPS — THE CALENDAR
 *
 * Everything with a date on it, laid out the way a calendar is: the month at
 * rest, a week or a day when the detail matters, and a plain list for
 * whoever just wants to know what is next.
 *
 * Two kinds of thing appear on it. A **follow-up** is derived — it is the
 * date a lead is next due, so it moves when the lead moves and cannot be
 * created here. A **meeting** is a real appointment with a time, and can be
 * made from any day on the grid.
 *
 * Clicking anything opens it. Clicking an empty day opens that day. Details
 * typed into an entry are saved against the thing itself — the meeting's
 * notes, or the lead's follow-up note — so they show on the entry from then
 * on and travel with the record rather than living in the calendar.
 */

type ViewMode = 'month' | 'week' | 'day' | 'agenda';
const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 7am — 8pm
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface CalEvent {
  id: string;
  kind: 'followup' | 'meeting';
  date: string;
  time: string;
  hour: number;
  label: string;
  sub: string;
  note: string;
  leadId?: string;
  meetingId?: string;
  colour: string;
  overdue: boolean;
  done: boolean;
}

export function FollowUpCalendar() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const {
    leads, meetings, salespersons, updateLead, updateMeeting, addMeeting,
  } = useDataStore();
  useEffect(() => { setActiveModule('calendar'); }, [setActiveModule]);

  const [view, setView] = useState<ViewMode>('month');
  const [cursor, setCursor] = useState(new Date());
  /** The day whose list is open, or '' for none. */
  const [openDay, setOpenDay] = useState('');
  /** The entry whose details are open. */
  const [openEvent, setOpenEvent] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  /** The day a new meeting is being written for, or '' when not composing. */
  const [composing, setComposing] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);

  const td = todayISO();
  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  // ─── Everything with a date on it ───────────────────────────
  const events = useMemo<CalEvent[]>(() => {
    const ev: CalEvent[] = [];

    leads.forEach((l) => {
      if (l.deal_completed) return; // a finished deal no longer falls due
      const d = l.next_action_date || l.follow_up_date;
      if (!d) return;
      ev.push({
        id: `f:${l.id}`,
        kind: 'followup',
        date: d,
        time: '09:00',
        hour: 9,
        label: l.organization,
        sub: l.resolution_code || l.stage,
        note: l.follow_up_note || '',
        leadId: l.id,
        colour: STAGE_COLORS[l.stage],
        overdue: d < td,
        done: false,
      });
    });

    meetings.filter((m) => m.status !== 'Cancelled').forEach((m) => {
      const lead = leads.find((l) => l.id === m.lead_id || l.organization === m.customer_name);
      const hr = /^\d{1,2}:/.test(m.time || '') ? parseInt(m.time, 10) : 10;
      ev.push({
        id: `m:${m.id}`,
        kind: 'meeting',
        date: m.date,
        time: m.time || '10:00',
        hour: hr,
        label: m.customer_name,
        sub: [m.meeting_type, m.contact_person].filter(Boolean).join(' · '),
        note: m.notes || m.purpose || '',
        leadId: lead?.id,
        meetingId: m.id,
        colour: m.status === 'Completed' ? '#16a34a' : m.status === 'Not Attended' ? '#DC2626' : '#3b82f6',
        overdue: false,
        done: m.status === 'Completed',
      });
    });

    return ev.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [leads, meetings, td]);

  const byDay = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    events.forEach((e) => {
      const list = m.get(e.date);
      if (list) list.push(e); else m.set(e.date, [e]);
    });
    return m;
  }, [events]);

  const dayEvents = (d: string) => byDay.get(d) || [];
  const active = openEvent ? events.find((e) => e.id === openEvent) : undefined;

  useEffect(() => { setDraftNote(active?.note || ''); }, [openEvent]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Moving about ───────────────────────────────────────────
  const step = (dir: 1 | -1) => {
    const d = new Date(cursor);
    if (view === 'day') d.setDate(d.getDate() + dir);
    else if (view === 'week') d.setDate(d.getDate() + 7 * dir);
    else d.setMonth(d.getMonth() + dir);
    setCursor(d);
  };

  const weekStart = new Date(cursor);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  // Month grid, padded to whole weeks.
  const weeks = useMemo(() => {
    const firstDow = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const out: Array<Array<{ day: number; date: string }>> = [];
    let row: Array<{ day: number; date: string }> = [];
    for (let i = 0; i < firstDow; i++) row.push({ day: 0, date: '' });
    for (let d = 1; d <= days; d++) {
      row.push({ day: d, date: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` });
      if (row.length === 7) { out.push(row); row = []; }
    }
    if (row.length) { while (row.length < 7) row.push({ day: 0, date: '' }); out.push(row); }
    return out;
  }, [year, month]);

  const headerLabel = view === 'day'
    ? cursor.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : view === 'week'
      ? `${weekDays[0].toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} — ${weekDays[6].toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}`
      : cursor.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  // ─── Saving a detail against whatever it belongs to ─────────
  function saveNote() {
    if (!active) return;
    if (active.kind === 'meeting' && active.meetingId) {
      updateMeeting(active.meetingId, { notes: draftNote });
    } else if (active.leadId) {
      updateLead(active.leadId, { follow_up_note: draftNote });
    }
    setOpenEvent(null);
  }

  const exportPages = useMemo(() => [{
    name: 'Follow-Ups',
    sections: [
      {
        title: 'Summary',
        meta: [
          ['Entries', events.length],
          ['Overdue', events.filter((e) => e.overdue).length],
          ['Exported', new Date().toLocaleString('en-IN')],
        ] as Array<[string, string | number]>,
      },
      {
        title: 'Calendar',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'time', label: 'Time' },
          { key: 'kind', label: 'Kind' },
          { key: 'who', label: 'Customer' },
          { key: 'detail', label: 'Detail' },
          { key: 'note', label: 'Notes' },
          { key: 'overdue', label: 'Overdue' },
        ],
        rows: events.map((e) => ({
          date: e.date,
          time: e.time,
          kind: e.kind === 'followup' ? 'Follow-Up' : 'Meeting',
          who: e.label,
          detail: e.sub,
          note: e.note,
          overdue: e.overdue ? 'Yes' : 'No',
        })),
      },
    ],
  }], [events]);

  // ─── One entry, wherever it is drawn ────────────────────────
  const Chip = ({ e, compact }: { e: CalEvent; compact?: boolean }) => (
    <button
      onClick={(ev) => { ev.stopPropagation(); setOpenEvent(e.id); }}
      title={`${e.time} · ${e.label}${e.note ? ` — ${e.note}` : ''}`}
      className={`block w-full text-left rounded-md mb-0.5 truncate transition hover:opacity-80 ${
        compact ? 'px-1 py-0.5 text-[9px]' : 'px-1.5 py-1 text-[10.5px]'
      } font-semibold`}
      style={{
        background: e.colour + '18',
        color: e.colour,
        borderLeft: `3px solid ${e.colour}`,
        textDecoration: e.done ? 'line-through' : undefined,
      }}
    >
      {e.kind === 'meeting' ? '📅' : '→'} {compact ? '' : `${e.time} `}{e.label}
      {e.note && <span className="opacity-70"> · {e.note}</span>}
    </button>
  );

  return (
    <div className="page-column">
      <PageHeader
        title="Follow-Ups"
        purpose="Everything with a date on it — what is due, and what has been booked."
        exportPages={exportPages}
        actions={(
          <button
            onClick={() => setComposing(openDay || td)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-bss-red text-white hover:bg-red-700 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Meeting
          </button>
        )}
      />

      {/* Where in time, and how much of it is on screen */}
      <div className="card-quiet px-3 py-2 mb-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button onClick={() => step(-1)} className="p-1.5 rounded-lg hover:bg-muted" title="Previous"><ChevronLeft className="w-4 h-4" /></button>
          <button onClick={() => step(1)} className="p-1.5 rounded-lg hover:bg-muted" title="Next"><ChevronRight className="w-4 h-4" /></button>
          <button onClick={() => { setCursor(new Date()); setOpenDay(td); }} className="px-2.5 py-1 rounded-lg border-2 border-ink-soft text-[12px] font-bold hover:border-ink transition-colors">Today</button>
          <span className="text-[14px] font-extrabold ml-1.5">{headerLabel}</span>
        </div>
        <div className="flex gap-1">
          {(['month', 'week', 'day', 'agenda'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-2.5 py-1 rounded-lg text-[12px] font-bold capitalize transition-colors ${
                view === v ? 'bg-ink text-background' : 'border-2 border-ink-soft hover:border-ink'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* ── MONTH ── */}
      {view === 'month' && (
        <div className="card-bold overflow-hidden">
          <div className="grid grid-cols-7 border-b-2 border-ink-soft">
            {DOW.map((d) => (
              <div key={d} className="px-1 py-2 text-center text-[10.5px] font-bold uppercase tracking-wide text-muted-foreground">
                <span className="hidden sm:inline">{d}</span>
                <span className="sm:hidden">{d[0]}</span>
              </div>
            ))}
          </div>
          {weeks.map((w, wi) => (
            <div key={wi} className="grid grid-cols-7 border-b border-ink-soft/40 last:border-0">
              {w.map((cell, ci) => {
                const list = cell.date ? dayEvents(cell.date) : [];
                const isToday = cell.date === td;
                return (
                  <button
                    key={ci}
                    onClick={() => cell.date && setOpenDay(cell.date)}
                    disabled={!cell.day}
                    className={`min-h-[86px] p-1 text-left border-r border-ink-soft/30 last:border-0 align-top transition-colors ${
                      cell.day ? 'hover:bg-muted/40' : 'bg-muted/20 cursor-default'
                    } ${isToday ? 'bg-bss-red/[0.06]' : ''}`}
                  >
                    {cell.day > 0 && (
                      <>
                        <div className={`text-[11px] font-bold mb-0.5 ${isToday ? 'text-bss-red' : ''}`}>
                          {cell.day}
                        </div>
                        {list.slice(0, 3).map((e) => <Chip key={e.id} e={e} compact />)}
                        {list.length > 3 && (
                          <div className="text-[9px] font-semibold text-muted-foreground px-1">
                            +{list.length - 3} more
                          </div>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* ── WEEK ── */}
      {view === 'week' && (
        <div className="card-bold overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="flex border-b-2 border-ink-soft">
              <div className="w-14 flex-shrink-0" />
              {weekDays.map((d) => {
                const ds = localDate(d);
                return (
                  <button
                    key={ds}
                    onClick={() => setOpenDay(ds)}
                    className={`flex-1 text-center py-2 text-[11px] font-bold border-l border-ink-soft/30 hover:bg-muted/40 transition-colors ${
                      ds === td ? 'text-bss-red' : 'text-muted-foreground'
                    }`}
                  >
                    {d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}
                  </button>
                );
              })}
            </div>
            {HOURS.map((hr) => (
              <div key={hr} className="flex border-b border-ink-soft/20 last:border-0 min-h-[42px]">
                <div className="w-14 text-right pr-2 py-1 text-[9.5px] text-muted-foreground font-bold flex-shrink-0 border-r border-ink-soft/30">
                  {String(hr).padStart(2, '0')}:00
                </div>
                {weekDays.map((d) => {
                  const ds = localDate(d);
                  return (
                    <div key={ds} className="flex-1 border-l border-ink-soft/10 px-0.5 py-0.5 min-w-0">
                      {dayEvents(ds).filter((e) => e.hour === hr).map((e) => <Chip key={e.id} e={e} compact />)}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── DAY ── */}
      {view === 'day' && (
        <div className="card-bold overflow-hidden">
          {HOURS.map((hr) => {
            const ds = localDate(cursor);
            const list = dayEvents(ds).filter((e) => e.hour === hr);
            return (
              <div key={hr} className="flex border-b border-ink-soft/30 last:border-0 min-h-[50px]">
                <div className="w-16 text-right pr-2 py-1.5 text-[10.5px] text-muted-foreground font-bold flex-shrink-0 border-r border-ink-soft/30">
                  {String(hr).padStart(2, '0')}:00
                </div>
                <div className="flex-1 px-2 py-1 min-w-0">
                  {list.map((e) => <Chip key={e.id} e={e} />)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── AGENDA ── */}
      {view === 'agenda' && (
        <div className="card-bold p-5">
          {(() => {
            const upcoming = events.filter((e) => e.date >= td).slice(0, 40);
            if (!upcoming.length) {
              return <div className="text-center py-12 text-[13px] text-muted-foreground">Nothing Upcoming</div>;
            }
            return upcoming.map((e) => (
              <button
                key={e.id}
                onClick={() => setOpenEvent(e.id)}
                className="flex items-center gap-3 py-2.5 px-2 rounded-lg w-full text-left hover:bg-muted/40 transition-colors border-b border-ink-soft/30 last:border-0"
              >
                <div className="w-24 text-[12px] text-muted-foreground font-bold flex-shrink-0">{fmtDate(e.date)}</div>
                <div className="w-12 text-[11px] text-muted-foreground flex-shrink-0">{e.time}</div>
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: e.colour }} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-bold truncate">{e.label}</div>
                  <div className="text-[11px] text-muted-foreground truncate">{e.note || e.sub}</div>
                </div>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold flex-shrink-0 ${
                  e.kind === 'meeting' ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/30' : 'bg-amber-50 text-amber-600 dark:bg-amber-950/30'
                }`}>
                  {e.kind === 'meeting' ? 'Meeting' : 'Follow-Up'}
                </span>
              </button>
            ));
          })()}
        </div>
      )}

      {/* ── A day, opened ── */}
      {openDay && (
        <DayPanel
          date={openDay}
          events={dayEvents(openDay)}
          onClose={() => setOpenDay('')}
          onOpenEvent={(id) => setOpenEvent(id)}
          onAdd={() => setComposing(openDay)}
        />
      )}

      {/* ── An entry, opened ── */}
      {active && (
        <EventPanel
          e={active}
          note={draftNote}
          onNote={setDraftNote}
          onSave={saveNote}
          onClose={() => setOpenEvent(null)}
          onOpenLead={() => { if (active.leadId) navigate(`/crm/${active.leadId}`); }}
          onDelete={active.kind === 'meeting' ? () => setRemoving(active.meetingId || null) : undefined}
        />
      )}

      {/* ── A new meeting ── */}
      {composing && (
        <MeetingComposer
          date={composing}
          leads={leads}
          salespersons={salespersons}
          onClose={() => setComposing('')}
          onCreate={(m) => { addMeeting(m); setComposing(''); setOpenDay(m.date); }}
        />
      )}

      <Confirm
        open={!!removing}
        title="Cancel This Meeting?"
        body="It will be marked cancelled and leave the calendar. The record of it stays on the lead."
        confirmLabel="Yes, Cancel It"
        cancelLabel="Keep It"
        onConfirm={() => {
          if (removing) updateMeeting(removing, { status: 'Cancelled' });
          setRemoving(null);
          setOpenEvent(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}

// ─── A day's list ─────────────────────────────────────────────

function DayPanel({ date, events, onClose, onOpenEvent, onAdd }: {
  date: string;
  events: CalEvent[];
  onClose: () => void;
  onOpenEvent: (id: string) => void;
  onAdd: () => void;
}) {
  const d = new Date(`${date}T00:00:00`);
  return (
    <Drawer onClose={onClose} title={d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
      {events.length === 0 && (
        <div className="text-center py-10 text-[13px] text-muted-foreground">Nothing On This Day</div>
      )}
      <div className="space-y-1.5">
        {events.map((e) => (
          <button
            key={e.id}
            onClick={() => { onOpenEvent(e.id); onClose(); }}
            className="w-full text-left card-quiet p-3 hover:border-bss-red/40 transition-colors"
            style={{ borderLeft: `4px solid ${e.colour}` }}
          >
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              <span className="text-[12px] font-bold tabular-nums">{e.time}</span>
              <span className="text-[13px] font-bold truncate">{e.label}</span>
            </div>
            <div className="text-[11.5px] text-muted-foreground mt-0.5">{e.sub}</div>
            {e.note && <div className="text-[11.5px] mt-1">{e.note}</div>}
          </button>
        ))}
      </div>
      <button onClick={onAdd} className="btn-primary w-full justify-center mt-4">
        <Plus className="w-4 h-4" /> Add Meeting On This Day
      </button>
    </Drawer>
  );
}

// ─── One entry, with its details ──────────────────────────────

function EventPanel({ e, note, onNote, onSave, onClose, onOpenLead, onDelete }: {
  e: CalEvent;
  note: string;
  onNote: (v: string) => void;
  onSave: () => void;
  onClose: () => void;
  onOpenLead: () => void;
  onDelete?: () => void;
}) {
  return (
    <Drawer onClose={onClose} title={e.label}>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span
          className="px-2 py-0.5 rounded-md text-[11px] font-bold"
          style={{ background: e.colour + '1a', color: e.colour }}
        >
          {e.kind === 'meeting' ? 'Meeting' : 'Follow-Up'}
        </span>
        <span className="text-[12px] font-semibold text-muted-foreground inline-flex items-center gap-1">
          <CalendarDays className="w-3.5 h-3.5" /> {fmtDate(e.date)}
        </span>
        <span className="text-[12px] font-semibold text-muted-foreground inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" /> {e.time}
        </span>
        {e.overdue && <span className="text-[11px] font-bold text-bss-red">Overdue</span>}
      </div>

      <div className="text-[13px] text-muted-foreground mb-4">{e.sub}</div>

      <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground mb-1.5">
        Details
      </label>
      <div className="relative">
        <textarea
          value={note}
          onChange={(ev) => onNote(ev.target.value)}
          rows={5}
          placeholder={e.kind === 'meeting'
            ? 'What this meeting is for, what to take, anything agreed…'
            : 'What this follow-up is about, and what was promised…'}
          className="w-full px-3 py-2.5 pr-11 text-[13px] resize-y"
        />
        <div className="absolute right-2 top-2">
          <MicButton value={note} onChange={onNote} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground mt-1.5">
        Saved against the {e.kind === 'meeting' ? 'meeting' : 'lead'} itself, and shown on this
        entry from now on.
      </p>

      <div className="flex flex-wrap items-center gap-2 mt-5">
        <button onClick={onSave} className="btn-primary">Save Details</button>
        {e.leadId && (
          <button onClick={onOpenLead} className="btn-outline">
            Open Lead <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        {onDelete && (
          <button
            onClick={onDelete}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-bold text-muted-foreground hover:text-bss-red transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Cancel Meeting
          </button>
        )}
      </div>
    </Drawer>
  );
}

// ─── Booking a meeting from the calendar ──────────────────────

function MeetingComposer({ date, leads, salespersons, onClose, onCreate }: {
  date: string;
  leads: ReturnType<typeof useDataStore.getState>['leads'];
  salespersons: ReturnType<typeof useDataStore.getState>['salespersons'];
  onClose: () => void;
  onCreate: (m: Meeting) => void;
}) {
  const [form, setForm] = useState({
    organisation: '',
    freeName: '',
    contact_person: '',
    meeting_type: 'New Prospect',
    date,
    time: '10:00',
    salesperson_id: '',
    location: '',
    notes: '',
  });
  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  /* One row per organisation, so the same company booked twice does not
     appear twice in the list. */
  const companies = useMemo(() => {
    const seen = new Map<string, { name: string; lead: typeof leads[0] }>();
    leads.forEach((l) => { if (!seen.has(l.organization)) seen.set(l.organization, { name: l.organization, lead: l }); });
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [leads]);

  /* Choosing a known company fills in whoever is already on file for it. */
  function pickCompany(name: string) {
    const hit = companies.find((c) => c.name === name);
    setForm((p) => ({
      ...p,
      organisation: name,
      contact_person: hit?.lead.contact_name || p.contact_person,
      salesperson_id: hit?.lead.salesperson_id || p.salesperson_id,
    }));
  }

  const customer = form.organisation || form.freeName.trim();
  const lead = companies.find((c) => c.name === form.organisation)?.lead;
  const ready = !!customer && !!form.date && !!form.time;

  function create() {
    if (!ready) return;
    onCreate({
      id: uid(),
      lead_id: lead?.id,
      date: form.date,
      time: form.time,
      customer_name: customer,
      contact_person: form.contact_person,
      salesperson_id: form.salesperson_id,
      meeting_type: form.meeting_type as Meeting['meeting_type'],
      purpose: '',
      notes: form.notes,
      status: 'Scheduled',
      location: form.location,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }

  const lbl = 'block text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground mb-1.5';

  return (
    <Drawer onClose={onClose} title="Add Meeting">
      <div className="space-y-3.5">
        <div>
          <label className={lbl}>Company</label>
          <Select
            value={form.organisation}
            onChange={(e) => pickCompany(e.target.value)}
            searchable
            searchPlaceholder="Type A Company Name…"
            placeholder="Search Companies…"
            className="w-full"
          >
            <option value="">Not On File — Type A Name Below</option>
            {companies.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </Select>
          {!form.organisation && (
            <input
              value={form.freeName}
              onChange={(e) => set('freeName', e.target.value)}
              placeholder="Or type a company that is not on file yet"
              className="w-full px-3 py-2 text-[13px] mt-1.5"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={lbl}>Contact Person</label>
            <input value={form.contact_person} onChange={(e) => set('contact_person', e.target.value)} className="w-full px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className={lbl}>Meeting Type</label>
            <Select value={form.meeting_type} onChange={(e) => set('meeting_type', e.target.value)} className="w-full">
              {MEETING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={lbl}>Date</label>
            <input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} className="w-full px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className={lbl}>Time</label>
            <input type="time" value={form.time} onChange={(e) => set('time', e.target.value)} className="w-full px-3 py-2 text-[13px]" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={lbl}>Salesperson</label>
            <Select value={form.salesperson_id} onChange={(e) => set('salesperson_id', e.target.value)} className="w-full" placeholder="Unassigned">
              <option value="">Unassigned</option>
              {salespersons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
          <div>
            <label className={lbl}>Location</label>
            <div className="relative">
              <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Their office, our office, online…" className="w-full pl-8 pr-3 py-2 text-[13px]" />
            </div>
          </div>
        </div>

        <div>
          <label className={lbl}>Details</label>
          <div className="relative">
            <textarea
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
              rows={3}
              placeholder="What this meeting is for — optional"
              className="w-full px-3 py-2.5 pr-11 text-[13px] resize-y"
            />
            <div className="absolute right-2 top-2">
              <MicButton value={form.notes} onChange={(v) => set('notes', v)} />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button onClick={onClose} className="btn-outline">Cancel</button>
          <button onClick={create} disabled={!ready} className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed">
            Add To Calendar
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          You will be reminded on the day and again when the time arrives, and asked afterwards
          whether it went ahead.
        </p>
      </div>
    </Drawer>
  );
}

// ─── The panel everything above opens in ──────────────────────

function Drawer({ title, children, onClose }: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end scrim"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full sm:max-w-[440px] h-full bg-card border-l-2 border-ink-soft overflow-y-auto">
        <div className="flex items-start justify-between gap-3 p-5 border-b-2 border-ink-soft sticky top-0 bg-card z-10">
          <h2 className="text-[17px] font-extrabold leading-tight min-w-0">{title}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted flex-shrink-0" title="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
