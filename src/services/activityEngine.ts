// ═══════════════════════════════════════════════════════════════
// ACTIVITY (MEETING) TARGET ENGINE
// ───────────────────────────────────────────────────────────────
// Two completely independent pipelines, never merged:
//
//   CUSTOMER ACTIVITIES              CHANNEL PARTNER ACTIVITIES
//     New:      meetings/calls/emails    channel meetings
//     Existing: meetings/calls/emails    new partners
//     ↳ customer_grow_pct                active partners
//                                        ↳ channel_grow_pct
//
// Each stream has its own growth percentage, its own actuals, its own
// roll-up and its own forecast funnel. Changing one growth percentage
// can never affect the other.
//
// Users configure targets only. Actuals always come from logged data:
//   meetings   ← Meetings module
//   calls      ← Call logs
//   emails     ← Correspondence
//   partners   ← Channel Partner module
// ═══════════════════════════════════════════════════════════════
import type {
  ActivityTargetPlan, TargetPeriod, Lead, Product, Vertical, Entity,
  Meeting, ChannelPartner,
} from '@/types';
import {
  cycleStart, derivePeriodEnd, primaryVerticalId,
  conversionFactor, monthsPerCycle, monthsBetween, cycleOffset, growthMultiplier,
} from './targetEngine';

// ─── Growth, applied per stream ──────────────────────────────

/**
 * Customer activities grow by a PERCENTAGE each cycle. Weekly plans never grow.
 * Channel partner targets grow by a fixed NUMBER instead, handled separately.
 */
function customerGrowth(plan: ActivityTargetPlan, index: number): number {
  if (plan.period === 'Weekly' || index === 0) return 1;
  const pct = plan.customer_grow_pct;
  return pct ? Math.pow(1 + pct / 100, index) : 1;
}

/** Same float-noise-safe round-up used by the sales engine. */
function up(n: number, factor: number): number {
  const raw = (Number(n) || 0) * factor;
  return Math.ceil(Math.round(raw * 1e6) / 1e6);
}

export interface PromisedActivity {
  // Customer — new
  new_meetings: number;
  new_calls: number;
  new_emails: number;
  // Customer — existing
  existing_meetings: number;
  existing_calls: number;
  existing_emails: number;
  // Channel partner
  channel_meetings: number;
  channel_new_partners: number;
  channel_active_partners: number;
}

export const EMPTY_PROMISED_ACTIVITY: PromisedActivity = {
  new_meetings: 0, new_calls: 0, new_emails: 0,
  existing_meetings: 0, existing_calls: 0, existing_emails: 0,
  channel_meetings: 0, channel_new_partners: 0, channel_active_partners: 0,
};

/**
 * Promised activity for one occurrence.
 * The customer growth factor and the channel growth factor are computed and
 * applied separately, so the two streams can never influence each other.
 */
export function promisedActivityForOccurrence(plan: ActivityTargetPlan, index = 0): PromisedActivity {
  const gc = customerGrowth(plan, index);
  // Channel targets step up by a fixed NUMBER each period: 2 partners with a
  // grow number of 1 means 2, then 3, then 4 — never a percentage.
  const step = (base: number, grow: number) => Math.max(0, (Number(base) || 0) + (Number(grow) || 0) * index);
  return {
    new_meetings: up(plan.new_meetings, gc),
    new_calls: up(plan.new_calls, gc),
    new_emails: up(plan.new_emails, gc),
    existing_meetings: up(plan.existing_meetings, gc),
    existing_calls: up(plan.existing_calls, gc),
    existing_emails: up(plan.existing_emails, gc),
    channel_meetings: step(plan.channel_meetings, plan.channel_meeting_grow),
    channel_new_partners: step(plan.channel_new_partners, plan.channel_partner_grow),
    channel_active_partners: 0,
  };
}

export function addPromisedActivity(a: PromisedActivity, b: PromisedActivity): PromisedActivity {
  return {
    new_meetings: a.new_meetings + b.new_meetings,
    new_calls: a.new_calls + b.new_calls,
    new_emails: a.new_emails + b.new_emails,
    existing_meetings: a.existing_meetings + b.existing_meetings,
    existing_calls: a.existing_calls + b.existing_calls,
    existing_emails: a.existing_emails + b.existing_emails,
    channel_meetings: a.channel_meetings + b.channel_meetings,
    channel_new_partners: a.channel_new_partners + b.channel_new_partners,
    channel_active_partners: a.channel_active_partners + b.channel_active_partners,
  };
}

function scaleActivity(a: PromisedActivity, factor: number): PromisedActivity {
  const s = (n: number) => Math.ceil(Math.round(n * factor * 1e6) / 1e6);
  return {
    new_meetings: s(a.new_meetings), new_calls: s(a.new_calls), new_emails: s(a.new_emails),
    existing_meetings: s(a.existing_meetings), existing_calls: s(a.existing_calls), existing_emails: s(a.existing_emails),
    channel_meetings: s(a.channel_meetings), channel_new_partners: s(a.channel_new_partners),
    channel_active_partners: s(a.channel_active_partners),
  };
}

/**
 * Restate an activity target in a different period — 20 meetings a month
 * reads as 60 a quarter. The target itself never changes.
 */
export function promisedActivityAs(plan: ActivityTargetPlan, view: TargetPeriod): PromisedActivity {
  return scaleActivity(promisedActivityForOccurrence(plan, 0), conversionFactor(plan.period, view));
}

/**
 * Promised activity across a date range.
 *
 * Like sales targets, the range is measured in months and converted into the
 * plan's own cycles, so a monthly activity target covers a quarter by itself.
 * The two growth percentages still compound independently.
 */
export function promisedActivityInRange(plan: ActivityTargetPlan, from: string, to: string): PromisedActivity {
  if (!plan.start_date || !from || !to || from > to) return { ...EMPTY_PROMISED_ACTIVITY };

  const weekly = plan.period === 'Weekly';
  const gc = weekly ? 0 : plan.customer_grow_pct || 0;

  // Walk the cycles the window touches, exactly as the sales engine does, so
  // growth never compounds inside a single cycle and part cycles take their
  // proportional share.
  const firstIdx = cycleOffset(plan.start_date, from, plan.period);
  const lastIdx = cycleOffset(plan.start_date, to, plan.period);
  if (lastIdx < firstIdx) return { ...EMPTY_PROMISED_ACTIVITY };

  let custFactor = 0;
  /** Share of each cycle covered, kept so channel steps can reuse it. */
  const shares: Array<{ index: number; share: number }> = [];
  for (let i = firstIdx; i <= lastIdx && i - firstIdx < 2000; i++) {
    const cStart = cycleStart(plan.start_date, plan.period, i);
    const cEnd = derivePeriodEnd(cStart, plan.period);
    const overlapFrom = cStart > from ? cStart : from;
    const overlapTo = cEnd < to ? cEnd : to;
    if (overlapFrom > overlapTo) continue;
    const share = monthsBetween(overlapFrom, overlapTo) / monthsBetween(cStart, cEnd);
    shares.push({ index: i, share });
    custFactor += (gc ? Math.pow(1 + gc / 100, i) : 1) * share;
  }
  if (shares.length === 0) return { ...EMPTY_PROMISED_ACTIVITY };

  const base = promisedActivityForOccurrence(plan, 0);
  const customer = scaleActivity(base, custFactor);

  /**
   * Channel targets step up by a fixed number each period, so each cycle
   * contributes base + grow × its index, times the share covered. Stepping
   * back below zero is not meaningful, so a cycle never contributes less
   * than nothing.
   */
  const channelTotal = (b: number, grow: number) => {
    const g = weekly ? 0 : (Number(grow) || 0);
    const total = shares.reduce(
      (sum, { index, share }) => sum + Math.max(0, (Number(b) || 0) + g * index) * share, 0);
    return Math.max(0, Math.ceil(total));
  };

  return {
    new_meetings: customer.new_meetings,
    new_calls: customer.new_calls,
    new_emails: customer.new_emails,
    existing_meetings: customer.existing_meetings,
    existing_calls: customer.existing_calls,
    existing_emails: customer.existing_emails,
    channel_meetings: channelTotal(plan.channel_meetings, plan.channel_meeting_grow),
    channel_new_partners: channelTotal(plan.channel_new_partners, plan.channel_partner_grow),
    channel_active_partners: 0,
  };
}

export function promisedActivityForPlans(plans: ActivityTargetPlan[], from: string, to: string): PromisedActivity {
  return plans.reduce(
    (acc, p) => addPromisedActivity(acc, promisedActivityInRange(p, from, to)),
    { ...EMPTY_PROMISED_ACTIVITY },
  );
}

// ─── Actuals, computed from logged data ──────────────────────

export interface ActualActivity extends PromisedActivity {}

export const EMPTY_ACTUAL_ACTIVITY: ActualActivity = { ...EMPTY_PROMISED_ACTIVITY };

const day = (v?: string) => (v || '').slice(0, 10);
const inRange = (v: string | undefined, from: string, to: string) => {
  const d = day(v);
  return !!d && d >= from && d <= to;
};

/**
 * An organisation counts as an EXISTING customer once it has ever placed a
 * purchase order; until then every activity against it is new-customer
 * activity. Meetings carry their own explicit type and use that instead.
 */
export function existingOrganisations(leads: Lead[]): Set<string> {
  const out = new Set<string>();
  leads.forEach((l) => { if (l.purchase_order) out.add(l.organization.trim().toLowerCase()); });
  return out;
}

export interface ActivitySources {
  meetings: Meeting[];
  callLogs: Array<{ lead_id?: string; created_at?: string; date?: string }>;
  correspondence: Array<{ lead_id?: string; sent_date?: string }>;
  channels: ChannelPartner[];
  leads: Lead[];
}

/**
 * Compute activity actuals for a date range.
 *
 * Meetings are classified by their own meeting_type; calls and emails are
 * classified by whether the organisation they belong to has ever purchased.
 * Channel partner numbers come from the Channel Partner module.
 */
export function computeActivityActuals(src: ActivitySources, from: string, to: string): ActualActivity {
  const { meetings, callLogs, correspondence, channels, leads } = src;

  const existingOrgs = existingOrganisations(leads);
  const leadById = new Map(leads.map((l) => [l.id, l]));
  const isExistingLead = (leadId?: string) => {
    const l = leadId ? leadById.get(leadId) : undefined;
    return l ? existingOrgs.has(l.organization.trim().toLowerCase()) : false;
  };

  // Meetings ← Meetings module. Only completed meetings count as activity done.
  const doneMeetings = meetings.filter((m) => m.status === 'Completed' && inRange(m.date, from, to));
  const new_meetings = doneMeetings.filter((m) => m.meeting_type === 'New Prospect').length;
  const existing_meetings = doneMeetings.filter((m) => m.meeting_type === 'Existing Customer').length;
  const channel_meetings = doneMeetings.filter((m) => m.meeting_type === 'Channel Partner').length;

  // Calls ← call logs
  const calls = callLogs.filter((c) => inRange(c.date || c.created_at, from, to));
  const existing_calls = calls.filter((c) => isExistingLead(c.lead_id)).length;
  const new_calls = calls.length - existing_calls;

  // Emails ← correspondence
  const emails = correspondence.filter((c) => inRange(c.sent_date, from, to));
  const existing_emails = emails.filter((c) => isExistingLead(c.lead_id)).length;
  const new_emails = emails.length - existing_emails;

  // Channel partners ← Channel Partner module.
  // New = onboarded within the period. Active = live relationships as of the
  // period end, which is a standing count rather than a period count.
  const channel_new_partners = channels.filter((c) => inRange(c.created_at, from, to)).length;
  const channel_active_partners = channels.filter(
    (c) => c.status === 'Active' && day(c.created_at) <= to,
  ).length;

  return {
    new_meetings, new_calls, new_emails,
    existing_meetings, existing_calls, existing_emails,
    channel_meetings, channel_new_partners, channel_active_partners,
  };
}

export function addActualActivity(a: ActualActivity, b: ActualActivity): ActualActivity {
  return addPromisedActivity(a, b);
}

// ─── Comparison rows ─────────────────────────────────────────

export interface ActivityComparison {
  key: keyof PromisedActivity;
  label: string;
  promised: number;
  actual: number;
  variance: number;
  achievement: number;
}

function cmp(key: keyof PromisedActivity, label: string, p: PromisedActivity, a: ActualActivity): ActivityComparison {
  const promised = p[key];
  const actual = a[key];
  return {
    key, label, promised, actual,
    variance: actual - promised,
    achievement: promised > 0 ? Math.round((actual / promised) * 100) : (actual > 0 ? 100 : 0),
  };
}

/** Tab 1, Section 1 — New customers. Each metric keeps its own row. */
export function newCustomerRows(p: PromisedActivity, a: ActualActivity): ActivityComparison[] {
  return [
    cmp('new_meetings', 'Meetings', p, a),
    cmp('new_calls', 'Phone Calls', p, a),
    cmp('new_emails', 'Emails', p, a),
  ];
}

/** Tab 1, Section 2 — Existing customers. */
export function existingCustomerRows(p: PromisedActivity, a: ActualActivity): ActivityComparison[] {
  return [
    cmp('existing_meetings', 'Meetings', p, a),
    cmp('existing_calls', 'Phone Calls', p, a),
    cmp('existing_emails', 'Emails', p, a),
  ];
}

/** Tab 2 — Channel partner activities, kept entirely separate. */
export function channelRows(p: PromisedActivity, a: ActualActivity): ActivityComparison[] {
  return [
    cmp('channel_meetings', 'Meetings', p, a),
    cmp('channel_new_partners', 'New Channel Partners', p, a),
    cmp('channel_active_partners', 'Active Channel Partners', p, a),
  ];
}

// ─── Roll-up: Vertical → Entity → Company ────────────────────

export interface ActivityVerticalRollup {
  vertical: Vertical;
  plans: ActivityTargetPlan[];
  promised: PromisedActivity;
  actual: ActualActivity;
}

export interface ActivityEntityRollup {
  entity: Entity;
  verticals: ActivityVerticalRollup[];
  promised: PromisedActivity;
  actual: ActualActivity;
}

export interface ActivityCompanyRollup {
  entities: ActivityEntityRollup[];
  promised: PromisedActivity;
  actual: ActualActivity;
}

/** Which vertical a meeting belongs to, resolved through its lead's products. */
function meetingVerticalId(m: Meeting, leads: Lead[], products: Product[]): string {
  const lead = m.lead_id
    ? leads.find((l) => l.id === m.lead_id)
    : leads.find((l) => l.organization.trim().toLowerCase() === (m.customer_name || '').trim().toLowerCase());
  return lead ? primaryVerticalId(lead, products) : '';
}

/** Which vertical a channel partner belongs to, via the products they carry. */
function channelVerticalId(c: ChannelPartner, products: Product[]): string {
  for (const pid of c.product_ids || []) {
    const p = products.find((x) => x.id === pid);
    if (p?.vertical_id) return p.vertical_id;
  }
  return '';
}

export function buildActivityRollup(args: {
  entities: Entity[];
  verticals: Vertical[];
  products: Product[];
  leads: Lead[];
  meetings: Meeting[];
  callLogs: Array<{ lead_id?: string; created_at?: string; date?: string }>;
  correspondence: Array<{ lead_id?: string; sent_date?: string }>;
  channels: ChannelPartner[];
  plans: ActivityTargetPlan[];
  from: string;
  to: string;
  entityId?: string;
  verticalId?: string;
}): ActivityCompanyRollup {
  const {
    entities, verticals, products, leads, meetings, callLogs, correspondence,
    channels, plans, from, to,
  } = args;

  // Bucket every record once, by the vertical it belongs to.
  const leadVertical = new Map(leads.map((l) => [l.id, primaryVerticalId(l, products)]));
  const bucket = <T,>(rows: T[], vid: (r: T) => string) => {
    const m = new Map<string, T[]>();
    rows.forEach((r) => {
      const k = vid(r);
      if (!k) return;
      const b = m.get(k);
      if (b) b.push(r); else m.set(k, [r]);
    });
    return m;
  };

  const leadsBy = bucket(leads, (l) => leadVertical.get(l.id) || '');
  const meetingsBy = bucket(meetings, (m) => meetingVerticalId(m, leads, products));
  const callsBy = bucket(callLogs, (c) => (c.lead_id && leadVertical.get(c.lead_id)) || '');
  const mailsBy = bucket(correspondence, (c) => (c.lead_id && leadVertical.get(c.lead_id)) || '');
  const channelsBy = bucket(channels, (c) => channelVerticalId(c, products));

  const scopedEntities = entities.filter((e) => !args.entityId || e.id === args.entityId);

  const entityRollups: ActivityEntityRollup[] = scopedEntities.map((entity) => {
    const own = verticals.filter((v) =>
      v.entity_id === entity.id && (!args.verticalId || v.id === args.verticalId));

    const verticalRollups: ActivityVerticalRollup[] = own.map((vertical) => {
      const vPlans = plans.filter((p) => p.vertical_id === vertical.id);
      return {
        vertical,
        plans: vPlans,
        promised: promisedActivityForPlans(vPlans, from, to),
        actual: computeActivityActuals({
          meetings: meetingsBy.get(vertical.id) || [],
          callLogs: callsBy.get(vertical.id) || [],
          correspondence: mailsBy.get(vertical.id) || [],
          channels: channelsBy.get(vertical.id) || [],
          leads: leadsBy.get(vertical.id) || [],
        }, from, to),
      };
    });

    return {
      entity,
      verticals: verticalRollups,
      promised: verticalRollups.reduce((a, v) => addPromisedActivity(a, v.promised), { ...EMPTY_PROMISED_ACTIVITY }),
      actual: verticalRollups.reduce((a, v) => addActualActivity(a, v.actual), { ...EMPTY_ACTUAL_ACTIVITY }),
    };
  });

  return {
    entities: entityRollups,
    promised: entityRollups.reduce((a, e) => addPromisedActivity(a, e.promised), { ...EMPTY_PROMISED_ACTIVITY }),
    actual: entityRollups.reduce((a, e) => addActualActivity(a, e.actual), { ...EMPTY_ACTUAL_ACTIVITY }),
  };
}

// ─── Plan helpers ────────────────────────────────────────────

/** One activity target per Entity + Vertical; the period is just its unit. */
export function findActivityPlan(
  plans: ActivityTargetPlan[], entityId: string, verticalId: string,
): ActivityTargetPlan | undefined {
  return plans.find((p) => p.entity_id === entityId && p.vertical_id === verticalId);
}

export function emptyActivityPlan(
  entityId: string, verticalId: string, period: TargetPeriod, startDate: string,
): ActivityTargetPlan {
  return {
    id: '', entity_id: entityId, vertical_id: verticalId, period,
    start_date: startDate, end_date: derivePeriodEnd(startDate, period),
    customer_grow_pct: 0,
    new_meetings: 0, new_calls: 0, new_emails: 0,
    existing_meetings: 0, existing_calls: 0, existing_emails: 0,
    channel_new_partners: 0, channel_partner_grow: 0,
    channel_meetings: 0, channel_meeting_grow: 0,
    is_active: true,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  };
}

export function activityPlanIsEmpty(p: ActivityTargetPlan): boolean {
  return !p.new_meetings && !p.new_calls && !p.new_emails
    && !p.existing_meetings && !p.existing_calls && !p.existing_emails
    && !p.channel_meetings && !p.channel_new_partners && !p.channel_active_partners;
}

/** Which of the two tabs have been filled in. */
export function configuredStreams(p: ActivityTargetPlan): { customer: boolean; channel: boolean } {
  return {
    customer: !!(p.new_meetings || p.new_calls || p.new_emails
      || p.existing_meetings || p.existing_calls || p.existing_emails),
    channel: !!(p.channel_meetings || p.channel_new_partners || p.channel_active_partners),
  };
}

// ─── Forecasting: two independent funnels ────────────────────

export interface FunnelStage {
  label: string;
  value: number;
  /** Conversion from the previous stage, as a percentage. */
  rate?: number;
  currency?: boolean;
}

export interface ForecastPeriod {
  index: number;
  start: string;
  end: string;
  stages: FunnelStage[];
}

export interface Funnel {
  name: string;
  growPct: number;
  periods: ForecastPeriod[];
  /** Observed conversion rates the projection is built on. */
  basis: { label: string; value: string }[];
}

const safeRate = (num: number, den: number) => (den > 0 ? num / den : 0);

/**
 * Forecast the CUSTOMER SALES FUNNEL from customer activity targets only.
 * Driven by customer_grow_pct; channel partner numbers never enter here.
 *
 *   Meetings → Quotes → Purchase Orders → Value
 *
 * Conversion rates are observed from historical records so the projection
 * reflects how this business actually converts activity into revenue.
 */
export function forecastCustomerFunnel(args: {
  plans: ActivityTargetPlan[];
  leads: Lead[];
  meetings: Meeting[];
  products: Product[];
  period: TargetPeriod;
  startDate: string;
  cycles: number;
}): Funnel {
  const { plans, leads, meetings, period, startDate, cycles } = args;

  // Observed history across all completed customer meetings.
  const customerMeetings = meetings.filter(
    (m) => m.status === 'Completed' && m.meeting_type !== 'Channel Partner').length;
  const quotes = leads.reduce((s, l) => s + (l.quotations || []).length, 0);
  const pos = leads.filter((l) => l.purchase_order).length;
  const poValue = leads.reduce((s, l) => s + (l.purchase_order?.value || 0), 0);

  const quotesPerMeeting = safeRate(quotes, customerMeetings);
  const poPerQuote = safeRate(pos, quotes);
  const valuePerPo = safeRate(poValue, pos);

  const periods: ForecastPeriod[] = [];
  for (let n = 0; n < cycles; n++) {
    const start = cycleStart(startDate, period, n);
    const end = derivePeriodEnd(start, period);
    // Sum the promised customer meetings across every plan for this cycle.
    const meetingsPromised = plans.reduce((s, p) => {
      const pa = promisedActivityForOccurrence(p, n);
      return s + pa.new_meetings + pa.existing_meetings;
    }, 0);
    const projQuotes = Math.round(meetingsPromised * quotesPerMeeting);
    const projPos = Math.round(projQuotes * poPerQuote);
    const projValue = Math.round(projPos * valuePerPo);

    periods.push({
      index: n, start, end,
      stages: [
        { label: 'Customer Meetings', value: meetingsPromised },
        { label: 'Quotations', value: projQuotes, rate: Math.round(quotesPerMeeting * 100) },
        { label: 'Purchase Orders', value: projPos, rate: Math.round(poPerQuote * 100) },
        { label: 'Projected Value', value: projValue, currency: true },
      ],
    });
  }

  return {
    name: 'Customer Sales Funnel',
    growPct: plans[0]?.customer_grow_pct || 0,
    periods,
    basis: [
      { label: 'Quotes Per Meeting', value: quotesPerMeeting.toFixed(2) },
      { label: 'POs Per Quote', value: poPerQuote.toFixed(2) },
      { label: 'Value Per PO', value: Math.round(valuePerPo).toLocaleString('en-IN') },
    ],
  };
}

/**
 * Forecast the CHANNEL PARTNER FUNNEL from channel targets only.
 * Driven by channel_grow_pct; customer activity never enters here.
 *
 *   Partner Meetings → New Partners → Active Partners → Value
 */
export function forecastChannelFunnel(args: {
  plans: ActivityTargetPlan[];
  channels: ChannelPartner[];
  period: TargetPeriod;
  startDate: string;
  cycles: number;
}): Funnel {
  const { plans, channels, period, startDate, cycles } = args;

  const active = channels.filter((c) => c.status === 'Active');
  // What a live partner is worth, from the sales target agreed with them.
  const valuePerActivePartner = safeRate(
    active.reduce((s, c) => s + (c.target_sales || 0), 0), active.length);

  const periods: ForecastPeriod[] = [];
  for (let n = 0; n < cycles; n++) {
    const start = cycleStart(startDate, period, n);
    const end = derivePeriodEnd(start, period);
    const pa = plans.reduce((acc, p) => {
      const v = promisedActivityForOccurrence(p, n);
      return {
        meetings: acc.meetings + v.channel_meetings,
        newPartners: acc.newPartners + v.channel_new_partners,
      };
    }, { meetings: 0, newPartners: 0 });

    // Active partners are not a target — they are what you already have plus
    // everyone signed up to and including this cycle.
    const signedSoFar = plans.reduce((sum, p) => {
      let total = 0;
      for (let i = 0; i <= n; i++) total += promisedActivityForOccurrence(p, i).channel_new_partners;
      return sum + total;
    }, 0);
    const activePartners = active.length + signedSoFar;

    periods.push({
      index: n, start, end,
      stages: [
        { label: 'Partner Meetings', value: pa.meetings },
        { label: 'New Partners', value: pa.newPartners, rate: pa.meetings > 0 ? Math.round((pa.newPartners / pa.meetings) * 100) : 0 },
        { label: 'Active Partners', value: activePartners },
        { label: 'Projected Value', value: Math.round(activePartners * valuePerActivePartner), currency: true },
      ],
    });
  }

  return {
    name: 'Channel Partner Funnel',
    growPct: plans[0]?.channel_grow_pct || 0,
    periods,
    basis: [
      { label: 'Active Partners Today', value: String(active.length) },
      { label: 'Value Per Active Partner', value: Math.round(valuePerActivePartner).toLocaleString('en-IN') },
    ],
  };
}
