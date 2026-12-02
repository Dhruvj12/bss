// ═══════════════════════════════════════════════════════════════
// TARGET PLANNING ENGINE
// ───────────────────────────────────────────────────────────────
// Turns TargetPlan rows into promised numbers for any date range,
// and computes the matching ACTUALS live from the operational
// modules. Users never type an actual value anywhere.
//
//   Quotes          ← Quotation module
//   Purchase Orders ← Purchase Order module
//   Sales           ← Sales Order module
//   Collection      ← Collection module (payments)
//
// Roll-up is always Vertical → Entity → Company.
// ═══════════════════════════════════════════════════════════════
import type {
  TargetPlan, TargetPeriod, Lead, Product, Vertical, Entity, PaymentTerm,
} from '@/types';

// ─── Period arithmetic ───────────────────────────────────────

const iso = (d: Date) => {
  // Local-date safe: avoids the UTC shift that toISOString() introduces.
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/**
 * The end date is ALWAYS derived — the user only ever picks a start date.
 *   Weekly    → start + 6 days
 *   Monthly   → last day of that calendar month
 *   Quarterly → last day of that calendar quarter
 *   Yearly    → last day of that calendar year
 */
export function derivePeriodEnd(startDate: string, period: TargetPeriod): string {
  if (!startDate) return '';
  const d = parse(startDate);
  switch (period) {
    case 'Weekly': {
      const e = new Date(d);
      e.setDate(e.getDate() + 6);
      return iso(e);
    }
    case 'Monthly':
      return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    case 'Quarterly': {
      const endMonth = Math.floor(d.getMonth() / 3) * 3 + 3;
      return iso(new Date(d.getFullYear(), endMonth, 0));
    }
    case 'Yearly':
      return iso(new Date(d.getFullYear(), 12, 0));
  }
}

/** Start of the Nth cycle after a plan's own start date. */
export function cycleStart(startDate: string, period: TargetPeriod, n: number): string {
  const d = parse(startDate);
  switch (period) {
    case 'Weekly': d.setDate(d.getDate() + 7 * n); break;
    case 'Monthly': d.setMonth(d.getMonth() + n); break;
    case 'Quarterly': d.setMonth(d.getMonth() + 3 * n); break;
    case 'Yearly': d.setFullYear(d.getFullYear() + n); break;
  }
  return iso(d);
}

/** Grow % does not apply to weekly plans. */
export function periodSupportsGrowth(period: TargetPeriod): boolean {
  return period !== 'Weekly';
}

// ─── Period as a unit of expression ──────────────────────────
//
// A period is only the unit a target was TYPED IN — never a separate target.
// Set 1,000 a month and the quarter is automatically 3,000 and the year
// 12,000. Nobody ever sets a weekly target and then has to set a monthly one
// as well: every view converts from the single number that was entered.

/** How many of these periods fit in a year. */
export function cyclesPerYear(period: TargetPeriod): number {
  switch (period) {
    case 'Weekly': return 52;
    case 'Monthly': return 12;
    case 'Quarterly': return 4;
    case 'Yearly': return 1;
  }
}

/** How many months one cycle of this period covers. */
export function monthsPerCycle(period: TargetPeriod): number {
  return 12 / cyclesPerYear(period);
}

/**
 * Factor to restate a target from one period into another.
 * Monthly → Quarterly is 3; Quarterly → Monthly is ⅓; Weekly → Monthly is 52/12.
 */
export function conversionFactor(from: TargetPeriod, to: TargetPeriod): number {
  return monthsPerCycle(to) / monthsPerCycle(from);
}

/**
 * Calendar-aware length of a date range, in months.
 * A whole calendar month is exactly 1, a quarter exactly 3, a year exactly 12,
 * and a part month counts as its share of that month's days.
 */
export function monthsBetween(from: string, to: string): number {
  if (!from || !to || from > to) return 0;
  return monthsSpan(from, to);
}

/**
 * How many whole cycles `date` sits from `anchor`, signed.
 *
 * Counted on the calendar rather than by elapsed days, so two month-starts are
 * exactly one month apart. This is what lets a target reach backwards: a plan
 * anchored to May is −1 from April, so April is May divided by the growth rate
 * rather than showing nothing.
 */
export function cycleOffset(anchor: string, date: string, period: TargetPeriod): number {
  if (!anchor || !date) return 0;
  const a = parse(anchor);
  const d = parse(date);
  switch (period) {
    case 'Weekly':
      return Math.floor(Math.round((d.getTime() - a.getTime()) / 86400000) / 7);
    case 'Monthly':
      return (d.getFullYear() - a.getFullYear()) * 12 + (d.getMonth() - a.getMonth());
    case 'Quarterly':
      return Math.floor(((d.getFullYear() - a.getFullYear()) * 12 + (d.getMonth() - a.getMonth())) / 3);
    case 'Yearly':
      return d.getFullYear() - a.getFullYear();
  }
}

function monthsSpan(from: string, to: string): number {
  const end = parse(to);
  let cur = parse(from);
  let months = 0;
  // Bounded so a malformed range can never spin.
  for (let guard = 0; guard < 1200; guard++) {
    const monthEnd = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
    const segEnd = monthEnd < end ? monthEnd : end;
    const daysInMonth = monthEnd.getDate();
    const days = Math.round((segEnd.getTime() - cur.getTime()) / 86400000) + 1;
    months += days / daysInMonth;
    if (segEnd >= end) break;
    cur = new Date(segEnd);
    cur.setDate(cur.getDate() + 1);
  }
  return months;
}

/**
 * Total growth multiplier across `n` cycles.
 * Without growth this is simply n. With growth it is the geometric sum, so
 * three monthly cycles at 10% give 1 + 1.1 + 1.21 = 3.31.
 */
export function growthMultiplier(growPct: number, n: number): number {
  if (n <= 0) return 0;
  if (!growPct) return n;
  const r = 1 + growPct / 100;
  return (Math.pow(r, n) - 1) / (r - 1);
}

export interface Occurrence {
  index: number;   // 0 = the plan's own first cycle
  start: string;
  end: string;
}

/**
 * Every occurrence of a recurring plan that overlaps [from, to].
 * Capped so a badly-dated plan can never spin forever.
 */
export function occurrencesInRange(plan: TargetPlan, from: string, to: string, cap = 520): Occurrence[] {
  if (!plan.start_date || !from || !to || from > to) return [];
  const out: Occurrence[] = [];
  for (let n = 0; n < cap; n++) {
    const start = cycleStart(plan.start_date, plan.period, n);
    const end = derivePeriodEnd(start, plan.period);
    if (start > to) break;          // future cycles are past the window
    if (end >= from) out.push({ index: n, start, end });
  }
  return out;
}

/** Growth multiplier for the Nth cycle. Weekly plans never grow. */
export function growthFactor(plan: TargetPlan, index: number): number {
  if (!periodSupportsGrowth(plan.period) || !plan.grow_pct) return 1;
  return Math.pow(1 + plan.grow_pct / 100, index);
}

// ─── Promised values ─────────────────────────────────────────

/** Targets and results are always kept apart for new and existing customers. */
export type Segment = 'new' | 'existing';

/** One customer segment's worth of promised figures. */
export interface SegmentValues {
  avg_quote_value: number;
  quote_count: number;
  quote_total: number;
  avg_po_value: number;
  po_count: number;
  po_total: number;
  sales_value: number;
  sales_qty: number;
  collection_value: number;
}

/** New, Existing, and the Total of the two — the three column groups. */
export interface PromisedValues {
  new: SegmentValues;
  existing: SegmentValues;
  total: SegmentValues;
}

const EMPTY_SEGMENT: SegmentValues = {
  avg_quote_value: 0, quote_count: 0, quote_total: 0,
  avg_po_value: 0, po_count: 0, po_total: 0,
  sales_value: 0, sales_qty: 0, collection_value: 0,
};

export const EMPTY_PROMISED: PromisedValues = {
  new: { ...EMPTY_SEGMENT }, existing: { ...EMPTY_SEGMENT }, total: { ...EMPTY_SEGMENT },
};

/** Strip float noise, then round up. */
const up = (n: number, factor = 1) => Math.ceil(Math.round((Number(n) || 0) * factor * 1e6) / 1e6);

/**
 * Combine two groups. Counts and values add; an average is the count-weighted
 * blend of the two averages, so a group with nothing in it leaves the other
 * group's average exactly as it was rather than nudging it.
 */
function addSegments(a: SegmentValues, b: SegmentValues): SegmentValues {
  const blend = (avgA: number, cA: number, avgB: number, cB: number) =>
    cA + cB > 0 ? Math.round((avgA * cA + avgB * cB) / (cA + cB)) : (avgA || avgB);
  return {
    quote_count: a.quote_count + b.quote_count,
    quote_total: a.quote_total + b.quote_total,
    avg_quote_value: blend(a.avg_quote_value, a.quote_count, b.avg_quote_value, b.quote_count),
    po_count: a.po_count + b.po_count,
    po_total: a.po_total + b.po_total,
    avg_po_value: blend(a.avg_po_value, a.po_count, b.avg_po_value, b.po_count),
    sales_value: a.sales_value + b.sales_value,
    sales_qty: a.sales_qty + b.sales_qty,
    collection_value: a.collection_value + b.collection_value,
  };
}

/** Build the Total group from its two halves. */
function withTotal(newSeg: SegmentValues, existingSeg: SegmentValues): PromisedValues {
  return { new: newSeg, existing: existingSeg, total: addSegments(newSeg, existingSeg) };
}

/**
 * Promised values for one occurrence of a plan, split by customer segment.
 * Totals are always derived (avg × count) and decimals are rounded UP.
 */
export function promisedForOccurrence(plan: TargetPlan, index = 0): PromisedValues {
  const g = growthFactor(plan, index);
  // Counts never fall below what was entered. An earlier period keeps the same
  // number of quotes as the target it was worked back from; only later periods
  // are asked for more. Values still work backwards normally.
  const gc = countGrowth(g);
  const seg = (avgQ: number, cntQ: number, avgP: number, cntP: number, sv: number, sq: number, cv: number): SegmentValues => {
    const aq = up(avgQ, g), cq = up(cntQ, gc), ap = up(avgP, g), cp = up(cntP, gc);
    return {
      avg_quote_value: aq, quote_count: cq, quote_total: aq * cq,
      avg_po_value: ap, po_count: cp, po_total: ap * cp,
      sales_value: up(sv, g), sales_qty: up(sq, gc), collection_value: up(cv, g),
    };
  };

  return withTotal(
    seg(plan.new_avg_quote_value, plan.new_quote_count, plan.new_avg_po_value, plan.new_po_count,
      plan.new_sales_value, plan.new_sales_qty, plan.new_collection_value),
    seg(plan.exist_avg_quote_value, plan.exist_quote_count, plan.exist_avg_po_value, plan.exist_po_count,
      plan.exist_sales_value, plan.exist_sales_qty, plan.exist_collection_value),
  );
}

export function addPromised(a: PromisedValues, b: PromisedValues): PromisedValues {
  return withTotal(addSegments(a.new, b.new), addSegments(a.existing, b.existing));
}

/**
 * A window changes a target in two separate ways, and they must not be mixed:
 *
 *   growth   — moving to a later period. Business grows on both fronts, so the
 *              AVERAGE deal gets bigger AND there are more of them.
 *   duration — the window being longer. Three months means three times the
 *              quotes, but each quote is no dearer, so only COUNTS rise.
 *
 * Totals are always derived as average × count, so they stay reconciled with
 * the two numbers shown beside them at every window.
 */
export interface ScaleFactors {
  growth: number;
  duration: number;
}

/**
 * Growth as it applies to a count. Counts rise into later periods but never
 * fall below the number entered, so working a target backwards leaves the
 * quote and PO counts exactly as they were set.
 */
const countGrowth = (growth: number) => (growth > 1 ? growth : 1);

function scaleSegment(p: SegmentValues, f: ScaleFactors): SegmentValues {
  const countF = countGrowth(f.growth) * f.duration;
  const avgQ = up(p.avg_quote_value, f.growth);
  const cntQ = up(p.quote_count, countF);
  const avgP = up(p.avg_po_value, f.growth);
  const cntP = up(p.po_count, countF);
  const both = f.growth * f.duration;
  return {
    avg_quote_value: avgQ,
    quote_count: cntQ,
    quote_total: avgQ * cntQ,
    avg_po_value: avgP,
    po_count: cntP,
    po_total: avgP * cntP,
    // Plain values carry the whole factor — they have no count to spread over.
    sales_value: up(p.sales_value, both),
    sales_qty: up(p.sales_qty, countF),
    collection_value: up(p.collection_value, both),
  };
}

function scalePromised(p: PromisedValues, f: ScaleFactors): PromisedValues {
  return withTotal(scaleSegment(p.new, f), scaleSegment(p.existing, f));
}

/**
 * Restate a target in a different period.
 * A monthly target of 1,000 read as Quarterly is 3,000; read as Yearly, 12,000.
 * The target itself is unchanged — only the unit it is being shown in.
 */
export function promisedAs(plan: TargetPlan, view: TargetPeriod): PromisedValues {
  const base = promisedForOccurrence(plan, 0);
  // Restating the unit only changes how long the window is, never how big a
  // single quote is, so the whole factor is duration.
  return scalePromised(base, { growth: 1, duration: conversionFactor(plan.period, view) });
}

/**
 * The same target expressed in a different unit, as a plan you can keep
 * editing. Used when the user switches the unit on the form: the numbers
 * convert, and it remains one target rather than becoming two.
 */
/**
 * The plan as it applies to a particular window, ready to keep editing.
 *
 * A target of 100,000 anchored to July at 20% growth *implies* 120,000 for
 * August and 364,000 for Q3 — so selecting those periods shows those numbers
 * rather than the original 100,000. Editing then re-anchors the target to the
 * period on screen, and growth carries on from there.
 */
export function impliedPlanFor(plan: TargetPlan, period: TargetPeriod, from: string, to: string): TargetPlan {
  const f = windowFactors(plan, from, to);
  const g = (n: number) => up(n, f.growth);
  // Counts follow growth as well as length, but never drop below what was set.
  const c = (n: number) => up(n, countGrowth(f.growth) * f.duration);
  const both = (n: number) => up(n, f.growth * f.duration);
  return {
    ...plan,
    period,
    start_date: from,
    end_date: derivePeriodEnd(from, period),
    // Averages rise with growth; counts rise with growth and with the window's
    // length, but hold at what was entered when looking backwards.
    new_avg_quote_value: g(plan.new_avg_quote_value),
    exist_avg_quote_value: g(plan.exist_avg_quote_value),
    new_avg_po_value: g(plan.new_avg_po_value),
    exist_avg_po_value: g(plan.exist_avg_po_value),
    new_quote_count: c(plan.new_quote_count),
    exist_quote_count: c(plan.exist_quote_count),
    new_po_count: c(plan.new_po_count),
    exist_po_count: c(plan.exist_po_count),
    new_sales_value: both(plan.new_sales_value),
    exist_sales_value: both(plan.exist_sales_value),
    new_sales_qty: c(plan.new_sales_qty),
    exist_sales_qty: c(plan.exist_sales_qty),
    new_collection_value: both(plan.new_collection_value),
    exist_collection_value: both(plan.exist_collection_value),
  };
}

export function restatePlan(plan: TargetPlan, to: TargetPeriod): TargetPlan {
  if (plan.period === to) return plan;
  const f = conversionFactor(plan.period, to);
  const s = (n: number) => up(n, f);
  return {
    ...plan,
    period: to,
    // Counts and totals scale with the unit; the average value of a single
    // quote or PO does not change just because the window got longer.
    new_quote_count: s(plan.new_quote_count),
    exist_quote_count: s(plan.exist_quote_count),
    new_po_count: s(plan.new_po_count),
    exist_po_count: s(plan.exist_po_count),
    new_sales_value: s(plan.new_sales_value),
    exist_sales_value: s(plan.exist_sales_value),
    new_sales_qty: s(plan.new_sales_qty),
    exist_sales_qty: s(plan.exist_sales_qty),
    new_collection_value: s(plan.new_collection_value),
    exist_collection_value: s(plan.exist_collection_value),
    end_date: derivePeriodEnd(plan.start_date, to),
  };
}

/**
 * Promised total for a plan across a date range.
 *
 * The range is measured in months, converted into however many of the plan's
 * own cycles that represents, and growth compounds across them. A plan set
 * monthly therefore covers a quarter automatically — there is never a second
 * plan to set for the longer period.
 */
export function promisedInRange(plan: TargetPlan, from: string, to: string): PromisedValues {
  if (!plan.start_date || !from || !to || from > to) return { ...EMPTY_PROMISED };
  const base = promisedForOccurrence(plan, 0);
  return scalePromised(base, windowFactors(plan, from, to));
}

/**
 * What a window is worth, split into how much the target has GROWN by then and
 * how LONG the window is.
 *
 * Walked cycle by cycle: each cycle the window touches contributes its own
 * grown value times the share of that cycle covered. A monthly target across a
 * quarter is month + month×growth + month×growth²; a quarterly target across
 * one month is a third of that quarter. Growth never compounds *inside* a
 * cycle, because a cycle has a single target.
 *
 * duration is the number of cycles covered, growth the average growth across
 * them — so August is 1 cycle at 1.20, while Q3 is 3 cycles averaging 1.21.
 */
export function windowFactors(plan: TargetPlan, from: string, to: string): ScaleFactors {
  const period = plan.period;
  const grow = periodSupportsGrowth(period) ? plan.grow_pct || 0 : 0;
  const r = 1 + grow / 100;

  const firstIdx = cycleOffset(plan.start_date, from, period);
  const lastIdx = cycleOffset(plan.start_date, to, period);
  if (lastIdx < firstIdx) return { growth: 1, duration: 0 };

  let weighted = 0;   // Σ growth_i × share_i  — the factor for totals
  let duration = 0;   // Σ share_i            — how many cycles are covered
  // Bounded so an extreme range can never spin.
  for (let i = firstIdx; i <= lastIdx && i - firstIdx < 2000; i++) {
    const cStart = cycleStart(plan.start_date, period, i);
    const cEnd = derivePeriodEnd(cStart, period);
    const overlapFrom = cStart > from ? cStart : from;
    const overlapTo = cEnd < to ? cEnd : to;
    if (overlapFrom > overlapTo) continue;
    const share = monthsBetween(overlapFrom, overlapTo) / monthsBetween(cStart, cEnd);
    weighted += (grow ? Math.pow(r, i) : 1) * share;
    duration += share;
  }
  return { growth: duration > 0 ? weighted / duration : 1, duration };
}

/** The combined factor a window applies to a total. */
export function rangeFactor(plan: TargetPlan, from: string, to: string): number {
  const f = windowFactors(plan, from, to);
  return f.growth * f.duration;
}

/** Promised total for several plans across a range. */
export function promisedForPlans(plans: TargetPlan[], from: string, to: string): PromisedValues {
  return plans.reduce((acc, p) => addPromised(acc, promisedInRange(p, from, to)), { ...EMPTY_PROMISED });
}

// ─── Vertical attribution ────────────────────────────────────

/**
 * A lead is attributed to ONE vertical — the vertical of its first resolvable
 * product. Single attribution keeps roll-ups exact: vertical totals sum to the
 * entity total, and entity totals sum to the company total, with no lead
 * counted twice and no value split into fractions.
 */
export function primaryVerticalId(lead: Lead, products: Product[]): string {
  for (const pid of lead.product_ids || []) {
    const p = products.find((x) => x.id === pid);
    if (p?.vertical_id) return p.vertical_id;
  }
  return '';
}

// ─── Actuals, computed live ──────────────────────────────────

export interface ActualSegment {
  quote_count: number;
  quote_value: number;
  avg_quote_value: number;
  po_count: number;
  po_value: number;
  avg_po_value: number;
  sales_value: number;
  sales_qty: number;
  collection_value: number;
  outstanding: number;
  overdue: number;
}

/** Actuals mirror the promised shape: New, Existing, and their Total. */
export interface ActualValues {
  new: ActualSegment;
  existing: ActualSegment;
  total: ActualSegment;
}

const EMPTY_ACTUAL_SEGMENT: ActualSegment = {
  quote_count: 0, quote_value: 0, avg_quote_value: 0,
  po_count: 0, po_value: 0, avg_po_value: 0,
  sales_value: 0, sales_qty: 0,
  collection_value: 0, outstanding: 0, overdue: 0,
};

export const EMPTY_ACTUALS: ActualValues = {
  new: { ...EMPTY_ACTUAL_SEGMENT }, existing: { ...EMPTY_ACTUAL_SEGMENT }, total: { ...EMPTY_ACTUAL_SEGMENT },
};

function addActualSegments(a: ActualSegment, b: ActualSegment): ActualSegment {
  const quote_count = a.quote_count + b.quote_count;
  const quote_value = a.quote_value + b.quote_value;
  const po_count = a.po_count + b.po_count;
  const po_value = a.po_value + b.po_value;
  return {
    quote_count, quote_value,
    avg_quote_value: quote_count ? Math.round(quote_value / quote_count) : 0,
    po_count, po_value,
    avg_po_value: po_count ? Math.round(po_value / po_count) : 0,
    sales_value: a.sales_value + b.sales_value,
    sales_qty: a.sales_qty + b.sales_qty,
    collection_value: a.collection_value + b.collection_value,
    outstanding: a.outstanding + b.outstanding,
    overdue: a.overdue + b.overdue,
  };
}

const withActualTotal = (n: ActualSegment, e: ActualSegment): ActualValues =>
  ({ new: n, existing: e, total: addActualSegments(n, e) });

/**
 * Which segment a lead belongs to.
 * The lead's own New/Existing flag wins; where it is unset, an organisation
 * counts as existing once it has ever placed a purchase order.
 */
export function segmentOfLead(lead: Lead, existingOrgs: Set<string>): Segment {
  if (lead.customer_type === 'Existing') return 'existing';
  if (lead.customer_type === 'New') return 'new';
  return existingOrgs.has(lead.organization.trim().toLowerCase()) ? 'existing' : 'new';
}

/** Organisations that have ever placed a purchase order. */
export function purchasedOrganisations(leads: Lead[]): Set<string> {
  const out = new Set<string>();
  leads.forEach((l) => { if (l.purchase_order) out.add(l.organization.trim().toLowerCase()); });
  return out;
}

const within = (d: string | undefined, from: string, to: string) => !!d && d >= from && d <= to;

/**
 * Due date for the unpaid part of a purchase order, from its payment terms.
 * Milestones are consumed in sequence against what has been paid; the first
 * milestone not fully covered sets the due date. Falls back to net-30.
 */
function dueDateForBalance(
  poDate: string, poValue: number, paid: number, termName: string | undefined, paymentTerms: PaymentTerm[],
): string {
  const term = termName ? paymentTerms.find((t) => t.name === termName) : undefined;
  const milestones = term?.milestones?.length
    ? [...term.milestones].sort((a, b) => a.sequence - b.sequence)
    : [{ id: 'default', description: 'Net 30', percentage: 100, due_days: 30, sequence: 1 }];

  let covered = paid;
  for (const m of milestones) {
    const slice = (poValue * (m.percentage || 0)) / 100;
    if (covered < slice) {
      const d = parse(poDate);
      d.setDate(d.getDate() + (m.due_days || 0));
      return iso(d);
    }
    covered -= slice;
  }
  const d = parse(poDate);
  d.setDate(d.getDate() + (milestones[milestones.length - 1]?.due_days || 30));
  return iso(d);
}

const sumBy = <T,>(rows: T[], fn: (r: T) => number) => rows.reduce((s, r) => s + (fn(r) || 0), 0);

/**
 * Compute actuals for a set of leads over a date range.
 * Every number here comes from live operational records — nothing is stored
 * on the target and nothing is entered by a user.
 */
export function computeActuals(
  leads: Lead[], from: string, to: string, paymentTerms: PaymentTerm[] = [], asOf?: string,
): ActualValues {
  // Split the leads, then measure each group with the same yardstick.
  const existingOrgs = purchasedOrganisations(leads);
  const newLeads: Lead[] = [];
  const existingLeads: Lead[] = [];
  leads.forEach((l) => (segmentOfLead(l, existingOrgs) === 'new' ? newLeads : existingLeads).push(l));
  return withActualTotal(
    actualsForSegment(newLeads, from, to, paymentTerms, asOf),
    actualsForSegment(existingLeads, from, to, paymentTerms, asOf),
  );
}

function actualsForSegment(
  leads: Lead[], from: string, to: string, paymentTerms: PaymentTerm[] = [], asOf?: string,
): ActualSegment {
  const today = asOf || iso(new Date());

  // Quotes ← Quotation module
  const quotes = leads.flatMap((l) => (l.quotations || []).filter((q) => within(q.date, from, to)));
  const quote_value = sumBy(quotes, (q) => q.total || 0);

  // Purchase Orders ← Purchase Order module
  const poLeads = leads.filter((l) => l.purchase_order && within(l.purchase_order.date, from, to));
  const po_value = sumBy(poLeads, (l) => l.purchase_order!.value || 0);

  // Sales ← Sales Order module. A sales order carries no line quantity, so
  // "quantity" is the number of sales orders completed in the period.
  const soLeads = leads.filter((l) => l.sales_order && within(l.sales_order.date, from, to));
  const sales_value = sumBy(soLeads, (l) => l.sales_order!.value || 0);

  // Collection ← Collection module
  const payments = leads.flatMap((l) => (l.payments || []).filter((p) => within(p.date, from, to)));
  const collection_value = sumBy(payments, (p) => p.amount || 0);

  // Outstanding / Overdue — from every PO raised up to the end of the period,
  // against everything collected up to that point. Overdue uses the due date
  // derived from the order's payment terms.
  let outstanding = 0;
  let overdue = 0;
  leads.forEach((l) => {
    const po = l.purchase_order;
    if (!po || !po.date || po.date > to) return;
    const paid = sumBy((l.payments || []).filter((p) => !p.date || p.date <= to), (p) => p.amount || 0);
    const balance = Math.max(0, (po.value || 0) - paid);
    if (balance <= 0) return;
    outstanding += balance;
    if (dueDateForBalance(po.date, po.value || 0, paid, po.payment_terms, paymentTerms) < today) {
      overdue += balance;
    }
  });

  return {
    quote_count: quotes.length,
    quote_value,
    avg_quote_value: quotes.length ? Math.round(quote_value / quotes.length) : 0,
    po_count: poLeads.length,
    po_value,
    avg_po_value: poLeads.length ? Math.round(po_value / poLeads.length) : 0,
    sales_value,
    sales_qty: soLeads.length,
    collection_value,
    outstanding,
    overdue,
  };
}

// ─── Promised vs Actual comparison ───────────────────────────

export type TargetFn = 'quotes' | 'purchase_orders' | 'sales' | 'collection';

/** One metric, measured in one customer segment. */
export interface Comparison {
  key: string;
  label: string;
  promised: number;
  actual: number;
  variance: number;      // actual − promised
  achievement: number;   // % of promise met
  currency: boolean;
  /** true when a lower number is the better outcome (outstanding, overdue) */
  inverse?: boolean;
}

const compare = (
  key: string, label: string, promised: number, actual: number, currency: boolean, inverse?: boolean,
): Comparison => ({
  key, label, promised, actual,
  variance: actual - promised,
  achievement: promised > 0 ? Math.round((actual / promised) * 100) : (actual > 0 ? 100 : 0),
  currency, inverse,
});

/** The metrics each of the four target tabs reports on. */
export const METRICS: Record<TargetFn, Array<{ key: string; label: string; currency: boolean; inverse?: boolean }>> = {
  quotes: [
    { key: 'avg_quote_value', label: 'Average Quote Value', currency: true },
    { key: 'quote_count', label: 'No. Of Quotes', currency: false },
    { key: 'quote_total', label: 'Total Quote Value', currency: true },
  ],
  purchase_orders: [
    { key: 'avg_po_value', label: 'Average PO Value', currency: true },
    { key: 'po_count', label: 'PO Count', currency: false },
    { key: 'po_total', label: 'Total PO Value', currency: true },
  ],
  sales: [
    { key: 'sales_value', label: 'Sales Value', currency: true },
    { key: 'sales_qty', label: 'Sales Quantity', currency: false },
  ],
  collection: [
    { key: 'collection_value', label: 'Collection', currency: true },
    { key: 'outstanding', label: 'Outstanding', currency: true, inverse: true },
    { key: 'overdue', label: 'Overdue', currency: true, inverse: true },
  ],
};

/** Read one metric out of a promised segment. */
export function promisedMetric(seg: SegmentValues, key: string): number {
  return (seg as any)[key] ?? 0;
}

/** Read the matching actual for a metric — the names differ for totals. */
export function actualMetric(seg: ActualSegment, key: string): number {
  if (key === 'quote_total') return seg.quote_value;
  if (key === 'po_total') return seg.po_value;
  return (seg as any)[key] ?? 0;
}

/** The rows shown for one function within one customer segment. */
export function comparisonsFor(
  fn: TargetFn,
  promised: PromisedValues,
  actual: ActualValues,
  segment: 'new' | 'existing' | 'total' = 'total',
): Comparison[] {
  const p = promised[segment];
  const a = actual[segment];
  return METRICS[fn].map((m) =>
    compare(m.key, m.label,
      m.inverse ? 0 : promisedMetric(p, m.key),
      actualMetric(a, m.key),
      m.currency, m.inverse));
}

/** Collection % = collected against everything billed (collected + outstanding). */
export function collectionPercent(actual: ActualValues, segment: 'new' | 'existing' | 'total' = 'total'): number {
  const a = actual[segment];
  const billed = a.collection_value + a.outstanding;
  return billed > 0 ? Math.round((a.collection_value / billed) * 100) : 0;
}

// ─── Roll-ups: Vertical → Entity → Company ───────────────────

export interface VerticalRollup {
  vertical: Vertical;
  plans: TargetPlan[];
  promised: PromisedValues;
  actual: ActualValues;
}

export interface EntityRollup {
  entity: Entity;
  verticals: VerticalRollup[];
  promised: PromisedValues;
  actual: ActualValues;
}

export interface CompanyRollup {
  entities: EntityRollup[];
  promised: PromisedValues;
  actual: ActualValues;
}

function addActuals(a: ActualValues, b: ActualValues): ActualValues {
  return withActualTotal(
    addActualSegments(a.new, b.new),
    addActualSegments(a.existing, b.existing),
  );
}

/**
 * Build the full Vertical → Entity → Company roll-up for a date range.
 * Totals at every level are computed; nothing is ever entered by hand.
 */
export function buildRollup(args: {
  entities: Entity[];
  verticals: Vertical[];
  products: Product[];
  leads: Lead[];
  plans: TargetPlan[];
  paymentTerms?: PaymentTerm[];
  from: string;
  to: string;
  /** Restrict to one entity / vertical (the standard hierarchy filter). */
  entityId?: string;
  verticalId?: string;
}): CompanyRollup {
  const { entities, verticals, products, leads, plans, paymentTerms = [], from, to } = args;

  // Bucket every lead by its single attributed vertical, once.
  const leadsByVertical = new Map<string, Lead[]>();
  leads.forEach((l) => {
    const vid = primaryVerticalId(l, products);
    if (!vid) return;
    const bucket = leadsByVertical.get(vid);
    if (bucket) bucket.push(l);
    else leadsByVertical.set(vid, [l]);
  });

  const scopedEntities = entities.filter((e) => !args.entityId || e.id === args.entityId);

  const entityRollups: EntityRollup[] = scopedEntities.map((entity) => {
    const own = verticals.filter((v) =>
      v.entity_id === entity.id && (!args.verticalId || v.id === args.verticalId));

    const verticalRollups: VerticalRollup[] = own.map((vertical) => {
      const vPlans = plans.filter((p) => p.vertical_id === vertical.id);
      return {
        vertical,
        plans: vPlans,
        promised: promisedForPlans(vPlans, from, to),
        actual: computeActuals(leadsByVertical.get(vertical.id) || [], from, to, paymentTerms),
      };
    });

    return {
      entity,
      verticals: verticalRollups,
      // Entity total = sum of its verticals.
      promised: verticalRollups.reduce((a, v) => addPromised(a, v.promised), { ...EMPTY_PROMISED }),
      actual: verticalRollups.reduce((a, v) => addActuals(a, v.actual), { ...EMPTY_ACTUALS }),
    };
  });

  return {
    entities: entityRollups,
    // Company total = sum of every entity.
    promised: entityRollups.reduce((a, e) => addPromised(a, e.promised), { ...EMPTY_PROMISED }),
    actual: entityRollups.reduce((a, e) => addActuals(a, e.actual), { ...EMPTY_ACTUALS }),
  };
}

// ─── Plan identity ───────────────────────────────────────────

/**
 * A vertical has ONE target. The period on it records the unit it was entered
 * in — it never means "a target that only applies to that period", so there is
 * no separate weekly plan to find alongside a monthly one.
 */
export function findExistingPlan(
  plans: TargetPlan[], entityId: string, verticalId: string,
): TargetPlan | undefined {
  return plans.find((p) => p.entity_id === entityId && p.vertical_id === verticalId);
}

export function emptyPlan(entityId: string, verticalId: string, period: TargetPeriod, startDate: string): TargetPlan {
  return {
    id: '', entity_id: entityId, vertical_id: verticalId, period,
    start_date: startDate, end_date: derivePeriodEnd(startDate, period), grow_pct: 0,
    new_avg_quote_value: 0, new_quote_count: 0, exist_avg_quote_value: 0, exist_quote_count: 0,
    new_avg_po_value: 0, new_po_count: 0, exist_avg_po_value: 0, exist_po_count: 0,
    new_sales_value: 0, new_sales_qty: 0, exist_sales_value: 0, exist_sales_qty: 0,
    new_collection_value: 0, exist_collection_value: 0,
    is_active: true,
    created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  };
}

/** Has anything actually been planned on this plan? */
export function planIsEmpty(p: TargetPlan): boolean {
  return !p.new_avg_quote_value && !p.new_quote_count && !p.exist_avg_quote_value && !p.exist_quote_count
    && !p.new_avg_po_value && !p.new_po_count && !p.exist_avg_po_value && !p.exist_po_count
    && !p.new_sales_value && !p.new_sales_qty && !p.exist_sales_value && !p.exist_sales_qty
    && !p.new_collection_value && !p.exist_collection_value;
}

/** Which of the four tabs have been filled in, across either segment. */
export function configuredFunctions(p: TargetPlan): Record<string, boolean> {
  return {
    quotes: !!(p.new_avg_quote_value || p.new_quote_count || p.exist_avg_quote_value || p.exist_quote_count),
    purchase_orders: !!(p.new_avg_po_value || p.new_po_count || p.exist_avg_po_value || p.exist_po_count),
    sales: !!(p.new_sales_value || p.new_sales_qty || p.exist_sales_value || p.exist_sales_qty),
    collection: !!(p.new_collection_value || p.exist_collection_value),
  };
}
