import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDataStore } from '@/services/dataStore';
import { fmtDate, todayISO, uid } from '@/utils';
import { Bell, X } from 'lucide-react';
import { Req } from '@/components/shared/Req';
import { MicButton } from '@/components/shared/NotesField';
import { Select } from '@/components/shared/Select';
import { useBlockingPrompt } from '@/services/blockingPrompt';

// Only trigger if the meeting's date+time is in the past

// Only trigger if the follow-up date+time is in the past (end of that day if no time)
const isFollowUpPast = (d?: string) => {
  if (!d) return false;
  // treat as end-of-day so it only fires after the day is over OR the moment passes
  const dt = new Date(`${d}T00:00:00`);
  return dt.getTime() < Date.now();
};

const isToday = (d?: string) => d ? d.slice(0, 10) === todayISO() : false;
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

const STORAGE_KEYS = {
  dismissedFollowups: 'bss_dismissed_followups_v2',
  todayDoneDay: 'bss_last_today_day',
};

function loadSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return new Set(JSON.parse(raw));
  } catch {}
  return new Set();
}

function saveSet(key: string, s: Set<string>) {
  try { localStorage.setItem(key, JSON.stringify([...s])); } catch {}
}

export function FollowUpReminder() {
  const navigate = useNavigate();
  const { leads, updateLead, addActivity } = useDataStore();
  const [tick, setTick] = useState(0);
  const setFollowUpShowing = useBlockingPrompt((b) => b.setFollowUpShowing);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60000); // check every minute
    return () => clearInterval(id);
  }, []);

  const td = todayISO();

  // ─── Persistent sets so answered items never reappear ───
  const [dismissedFollowups] = useState<Set<string>>(() => loadSet(STORAGE_KEYS.dismissedFollowups));

  const persistDismissFollowup = (id: string) => {
    dismissedFollowups.add(id);
    saveSet(STORAGE_KEYS.dismissedFollowups, dismissedFollowups);
  };


  // ─── Overdue follow-up leads (date is past, not yet dismissed) ───
  // A follow-up is a date, nothing more. It is asked about because it fell
  // due, not because anyone typed a label for it.
  const overdueLeads = useMemo(() =>
    leads.filter((l) =>
      !l.deal_completed &&
      (l.next_action_date || l.follow_up_date) &&
      isFollowUpPast(l.next_action_date || l.follow_up_date) &&
      !dismissedFollowups.has(l.id)
    ),
    [leads, tick, dismissedFollowups]
  );

  // ─── Today's leads (only show once per day, not blocking) ───
  const todayLeads = useMemo(() =>
    leads.filter((l) =>
      !l.deal_completed &&
      (l.next_action_date || l.follow_up_date) &&
      isToday(l.next_action_date || l.follow_up_date) &&
      !isFollowUpPast(l.next_action_date || l.follow_up_date) &&
      !dismissedFollowups.has(l.id)
    ),
    [leads, tick, dismissedFollowups]
  );

  // ─── Queue state (in-memory, deduped by persistent dismissed sets) ───
  const [queue, setQueue] = useState<string[]>([]);
  const [seenIds] = useState<Set<string>>(new Set());

  const [todayDone, setTodayDone] = useState(() => {
    const lastDay = localStorage.getItem(STORAGE_KEYS.todayDoneDay);
    return lastDay === todayISO();
  });

  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const [text, setText] = useState('');
  const [reschedule, setReschedule] = useState(true);
  const [rsDate, setRsDate] = useState('');
  const [rsType, setRsType] = useState('Call');


  // Auto-add overdue leads to queue (no duplicates)
  useEffect(() => {
    overdueLeads.forEach((l) => {
      if (!seenIds.has(l.id) && !queue.includes(l.id)) {
        seenIds.add(l.id);
        setQueue((prev) => [...prev, l.id]);
      }
    });
  }, [overdueLeads]);

  // Reset todayDone on new day
  useEffect(() => {
    const lastDay = localStorage.getItem(STORAGE_KEYS.todayDoneDay);
    if (lastDay !== td) {
      setTodayDone(false);
      localStorage.setItem(STORAGE_KEYS.todayDoneDay, td);
    }
  }, [tick, td]);

  const curId = queue[0];
  const cur = curId ? leads.find((l) => l.id === curId) : null;

  const reset = () => { setAnswer(null); setText(''); setReschedule(true); setRsDate(''); setRsType('Call'); };

  function submitYes() {
    if (!cur || wordCount(text) < 2) return;
    const action = 'Follow-Up';
    addActivity({ id: uid(), lead_id: cur.id, entity_type: 'lead', entity_id: cur.id, activity_type: 'followup_done', description: `✅ ${action} conducted — ${text.trim()}`, created_by: '', created_at: new Date().toISOString() });
    updateLead(cur.id, { next_action_date: undefined, follow_up_date: undefined, last_contact_date: td });
    persistDismissFollowup(cur.id);
    setQueue((q) => q.slice(1));
    reset();
  }

  function submitNo() {
    if (!cur || wordCount(text) < 2) return;
    if (reschedule && !rsDate) return;
    const action = 'Follow-Up';
    let desc = `❌ ${action} not conducted — ${text.trim()}`;
    if (reschedule && rsDate) {
      desc += ` · Rescheduled (${rsType}) → ${fmtDate(rsDate)}`;
      updateLead(cur.id, { next_action_date: rsDate, follow_up_date: rsDate });
    } else {
      updateLead(cur.id, { next_action_date: undefined, follow_up_date: undefined });
    }
    addActivity({ id: uid(), lead_id: cur.id, entity_type: 'lead', entity_id: cur.id, activity_type: 'followup_done', description: desc, created_by: '', created_at: new Date().toISOString() });
    persistDismissFollowup(cur.id);
    setQueue((q) => q.slice(1));
    reset();
  }

  const inp = "w-full px-2.5 py-[7px] rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30";

  /* One question at a time: while this is up, the meeting attendance
     prompt stands down rather than stacking on top of it. */
  useEffect(() => {
    setFollowUpShowing(!!cur);
    return () => setFollowUpShowing(false);
  }, [cur, setFollowUpShowing]);

  // ── MANDATORY overdue follow-up popup ──
  if (cur) {
    const dueDate = cur.next_action_date || cur.follow_up_date;
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center scrim">
        <div className="bg-card rounded-xl w-[min(480px,95%)] shadow-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-border bg-amber-50 dark:bg-amber-950/20">
            <div className="flex items-center gap-2"><Bell className="w-4 h-4 text-amber-600" /><span className="text-sm font-bold">Overdue Follow-Up</span></div>
          </div>
          <div className="px-5 py-4">
            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 mb-4">
              <div className="text-sm font-bold">Did you follow up with <span className="text-bss-red">{cur.organization}</span>?</div>
              <div className="text-[11px] text-muted-foreground mt-1">Was due {fmtDate(dueDate)}</div>
            </div>

            {answer === null && (
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => { setAnswer('yes'); setText(''); }} className="py-3 rounded-lg text-sm font-bold bg-green-50 dark:bg-green-950/20 text-green-700 border border-green-200 dark:border-green-800 hover:bg-green-100 dark:hover:bg-green-950/40 transition">✅ Yes, I did</button>
                <button onClick={() => { setAnswer('no'); setText(''); }} className="py-3 rounded-lg text-sm font-bold bg-red-50 dark:bg-red-950/20 text-bss-red border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-950/40 transition">❌ No, I didn't</button>
              </div>
            )}

            {answer === 'yes' && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold text-foreground mb-1">Follow-Up Notes <Req /> <span className="text-muted-foreground font-normal">— min 2 words</span></label>
                  <MicButton value={text} onChange={setText} />
                </div>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className={`${inp} resize-y`} placeholder="What was discussed, decided, or agreed — type or dictate" autoFocus />
                <div className="text-[10px] text-muted-foreground mt-1">{wordCount(text)} word{wordCount(text) === 1 ? '' : 's'}</div>
                <div className="flex justify-between mt-3">
                  <button onClick={reset} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">← Back</button>
                  <button onClick={submitYes} disabled={wordCount(text) < 2} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Submit</button>
                </div>
              </div>
            )}

            {answer === 'no' && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold text-foreground mb-1">Why was it not conducted? <Req /></label>
                  <MicButton value={text} onChange={setText} />
                </div>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Reason — type or dictate (min 2 words)" autoFocus />
                <div className="text-[10px] text-muted-foreground mt-1">{wordCount(text)} word{wordCount(text) === 1 ? '' : 's'}</div>
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="text-xs font-bold mb-2">Reschedule Follow-Up</div>
                  {reschedule ? (
                    <div className="grid grid-cols-3 gap-2">
                      <Select value={rsType} onChange={(e) => setRsType(e.target.value)} className={inp}>
                        <option>Call</option><option>Meeting</option><option>Proposal</option><option>Email</option>
                      </Select>
                      <input type="date" value={rsDate} onChange={(e) => setRsDate(e.target.value)} className={inp} />
                      <button onClick={() => { setReschedule(false); setRsDate(''); }} className="text-[10px] text-muted-foreground hover:text-foreground">No Reschedule</button>
                    </div>
                  ) : (
                    <div className="text-[11px] text-muted-foreground">No reschedule — follow-up will be closed. <button onClick={() => setReschedule(true)} className="text-blue-600 hover:underline">Add One</button></div>
                  )}
                </div>
                <div className="flex justify-between mt-3">
                  <button onClick={reset} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">← Back</button>
                  <button onClick={submitNo} disabled={wordCount(text) < 2 || (reschedule && !rsDate)} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Submit</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* The meeting attendance question used to live here too. It is owned by
     MeetingAttendancePrompt now — that one cannot be dismissed without an
     answer, which is what the question is for. */

  return null;
}
