import type { Meeting } from '@/types';

/**
 * WATCHING THE CLOCK FOR MEETINGS
 *
 * A meeting that was booked and then forgotten is the most expensive thing in
 * a pipeline: the customer waited, nobody came, and the record still says the
 * deal is progressing. So the application watches the time itself.
 *
 * Three moments matter, and they are all decided here rather than inside a
 * component, so the calendar, the notification bell and the attendance prompt
 * can never disagree about whether a meeting is due.
 *
 *   1. The morning of  — "you have this today"
 *   2. The time itself — "this is starting now"
 *   3. Afterwards      — "did you actually go?", which must be answered
 */

/** A local YYYY-MM-DD, without the timezone shift `toISOString` introduces. */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** When a meeting starts, as a timestamp. Missing times are treated as 10am. */
export function startsAt(m: Pick<Meeting, 'date' | 'time'>): number {
  const time = /^\d{1,2}:\d{2}/.test(m.time || '') ? m.time : '10:00';
  const t = new Date(`${m.date}T${time.slice(0, 5)}:00`).getTime();
  return Number.isFinite(t) ? t : Number.POSITIVE_INFINITY;
}

/** Still expected to happen — not cancelled, not already written up. */
export const isPending = (m: Meeting) => m.status === 'Scheduled';

/** On today's list, and not yet started. */
export function isToday(m: Meeting, now: Date = new Date()): boolean {
  return m.date === localDate(now);
}

/** The start time has arrived, within the last hour. */
export function isStartingNow(m: Meeting, now: number = Date.now()): boolean {
  const t = startsAt(m);
  return t <= now && now - t < 60 * 60 * 1000;
}

/**
 * The meeting's time has been and gone and nobody has said what happened.
 *
 * A grace period keeps the question from arriving while the meeting is still
 * running — being asked "did you attend?" during the meeting would be absurd.
 */
export const ATTENDANCE_GRACE_MS = 60 * 60 * 1000;

export function awaitsAttendance(m: Meeting, now: number = Date.now()): boolean {
  return isPending(m) && startsAt(m) + ATTENDANCE_GRACE_MS <= now;
}

/** The oldest meeting still owing an answer — asked about one at a time. */
export function nextAwaitingAttendance(meetings: Meeting[], now: number = Date.now()): Meeting | null {
  const owed = meetings.filter((m) => awaitsAttendance(m, now));
  if (!owed.length) return null;
  return owed.sort((a, b) => startsAt(a) - startsAt(b))[0];
}

/** Words, as a person would count them. */
export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** The answer to "what happened" has to actually say something. */
export const MIN_OUTCOME_WORDS = 2;
export const outcomeIsEnough = (text: string) => wordCount(text) >= MIN_OUTCOME_WORDS;

/**
 * The notices owed right now, each with a key so it is only ever raised once.
 *
 * The key is the meeting and the kind of notice, so a meeting can produce a
 * "today" notice in the morning and a "starting" notice at eleven, but never
 * the same one twice however often this is called.
 */
export interface DueNotice {
  key: string;
  meetingId: string;
  kind: 'day' | 'time';
  title: string;
  message: string;
}

export function dueNotices(meetings: Meeting[], now: Date = new Date()): DueNotice[] {
  const out: DueNotice[] = [];
  const stamp = now.getTime();

  meetings.filter(isPending).forEach((m) => {
    const who = m.customer_name || 'a customer';
    if (isToday(m, now)) {
      out.push({
        key: `${m.id}:day:${m.date}`,
        meetingId: m.id,
        kind: 'day',
        title: 'Meeting Today',
        message: `${who} at ${m.time || '10:00'}${m.location ? ` · ${m.location}` : ''}`,
      });
    }
    if (isStartingNow(m, stamp)) {
      out.push({
        key: `${m.id}:time:${m.date}`,
        meetingId: m.id,
        kind: 'time',
        title: 'Meeting Starting Now',
        message: `${who}${m.contact_person ? ` · ${m.contact_person}` : ''}`,
      });
    }
  });

  return out;
}
