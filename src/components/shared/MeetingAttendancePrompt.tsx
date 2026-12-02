import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import {
  dueNotices, nextAwaitingAttendance, outcomeIsEnough, wordCount,
  MIN_OUTCOME_WORDS, startsAt,
} from '@/services/meetingWatch';
import { MicButton } from '@/components/shared/NotesField';
import { useBlockingPrompt } from '@/services/blockingPrompt';
import { CalendarClock, Check, X } from 'lucide-react';
import type { Notification } from '@/types';

/**
 * "DID YOU ATTEND THIS MEETING?"
 *
 * Once a meeting's time has passed, this arrives on its own — the same way a
 * notification does — and it does not go away until it is answered. There is
 * no close button and no click-outside, because the one thing this question
 * cannot do is be dismissed and forgotten: a meeting nobody wrote up is a
 * meeting the pipeline is still counting as progress.
 *
 * Whichever answer is given, a note of at least two words is required. "Yes"
 * on its own tells the next person reading the record nothing at all.
 *
 * The same component also runs the clock-watching for the notification bell,
 * since it is already mounted for the life of the session and already knows
 * which meetings are due.
 */

/** How often the clock is checked. A minute is well inside human tolerance. */
const TICK_MS = 60 * 1000;

export function MeetingAttendancePrompt() {
  const { meetings, updateMeeting, leads, addActivity, addNotification, notifications } = useDataStore();
  /* The overdue follow-up reminder asks first — it is about what happens
     next, while this is about what already happened and can wait. */
  const followUpShowing = useBlockingPrompt((b) => b.followUpShowing);
  const [now, setNow] = useState(() => Date.now());
  const [attended, setAttended] = useState<boolean | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(t);
  }, []);

  // ── The bell: raise anything owed, once each ──
  const raisedKeys = useMemo(
    () => new Set(notifications.map((n) => n.entity_id).filter(Boolean) as string[]),
    [notifications],
  );

  useEffect(() => {
    dueNotices(meetings, new Date(now)).forEach((d) => {
      if (raisedKeys.has(d.key)) return;
      const n: Notification = {
        id: uid(),
        user_id: '',
        type: 'meeting',
        title: d.title,
        message: d.message,
        entity_type: 'meeting',
        // The notice's own key, so the same one is never raised twice.
        entity_id: d.key,
        is_read: false,
        is_urgent: d.kind === 'time',
        created_at: new Date().toISOString(),
      };
      addNotification(n);
    });
  }, [now, meetings, raisedKeys, addNotification]);

  // ── The question ──
  const owed = useMemo(() => nextAwaitingAttendance(meetings, now), [meetings, now]);

  useEffect(() => { setAttended(null); setNote(''); }, [owed?.id]);

  if (!owed || followUpShowing) return null;

  const lead = leads.find((l) => l.id === owed.lead_id || l.organization === owed.customer_name);
  const enough = outcomeIsEnough(note);
  const words = wordCount(note);
  const when = new Date(startsAt(owed));

  function save() {
    if (attended === null || !enough || !owed) return;
    updateMeeting(owed.id, {
      status: attended ? 'Completed' : 'Not Attended',
      outcome: attended ? 'Attended' : 'Did Not Attend',
      notes: [owed.notes, note].filter(Boolean).join('\n'),
    });
    addActivity({
      id: uid(),
      lead_id: lead?.id,
      entity_type: 'meeting',
      entity_id: owed.id,
      activity_type: attended ? 'meeting_done' : 'meeting_missed',
      description: `${attended ? '✅ Attended' : '⛔ Did not attend'} — ${owed.customer_name}: ${note}`,
      created_by: '',
      created_at: new Date().toISOString(),
    });
  }

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 scrim">
      <div role="alertdialog" aria-modal="true" className="card-bold w-full max-w-[460px] p-6">
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-bss-red/10 text-bss-red flex items-center justify-center flex-shrink-0">
            <CalendarClock className="w-5 h-5" strokeWidth={2.5} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[16.5px] font-extrabold leading-tight">Did You Attend This Meeting?</h2>
            <p className="text-[13px] text-muted-foreground mt-1">
              <strong className="text-foreground">{owed.customer_name}</strong>
              {owed.contact_person ? ` · ${owed.contact_person}` : ''}
              <br />
              {when.toLocaleString('en-IN', {
                weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
              })}
              {owed.location ? ` · ${owed.location}` : ''}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-5">
          <button
            onClick={() => setAttended(true)}
            className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border-2 text-[13px] font-bold transition-colors ${
              attended === true
                ? 'border-green-600 bg-green-600 text-white'
                : 'border-ink-soft hover:border-ink'
            }`}
          >
            <Check className="w-4 h-4" /> Yes, I Attended
          </button>
          <button
            onClick={() => setAttended(false)}
            className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border-2 text-[13px] font-bold transition-colors ${
              attended === false
                ? 'border-bss-red bg-bss-red text-white'
                : 'border-ink-soft hover:border-ink'
            }`}
          >
            <X className="w-4 h-4" /> No, I Did Not
          </button>
        </div>

        <div className="mt-4">
          <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground mb-1.5">
            {attended === false ? 'What Happened Instead?' : 'What Came Out Of It?'}
          </label>
          <div className="relative">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder={attended === false
                ? 'e.g. Customer rescheduled to Friday'
                : 'e.g. Discussed pricing, quotation requested'}
              className="w-full px-3 py-2.5 pr-11 text-[13px] resize-y"
            />
            <div className="absolute right-2 top-2">
              <MicButton value={note} onChange={setNote} />
            </div>
          </div>
          <div className="text-[11px] mt-1">
            {enough
              ? <span className="text-muted-foreground">{words} words</span>
              : <span className="text-bss-red font-semibold">
                  At Least {MIN_OUTCOME_WORDS} Words — {words} So Far
                </span>}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 mt-5">
          <p className="text-[11px] text-muted-foreground max-w-[24ch]">
            This has to be answered before you carry on.
          </p>
          <button
            onClick={save}
            disabled={attended === null || !enough}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-bss-red text-white hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Record It
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
