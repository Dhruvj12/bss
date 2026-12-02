import { CRM_STAGES, type CRMStage, type Lead, type Quotation } from '@/types';

// ═══════════════════════════════════════════════════════════════
// STAGE GATES
// ───────────────────────────────────────────────────────────────
// A lead never moves because someone said so. It moves because the work
// that stage exists for has actually been done and recorded.
//
//   Lead        → Prospect      nothing to prove; it is simply worth pursuing
//   Prospect    → Approach      the qualification must be answered in full
//   Approach    → Negotiation   a quotation must exist, and have been sent
//   Negotiation → Order         a quotation must have been accepted
//   Order       → Collection    a sales order must exist and be delivered
//   Collection  → Done          the money must actually be in
//
// Every screen that can move a lead asks this file first, so the rules
// cannot drift apart between the Kanban, the resolution popup and the lead
// workspace. Nothing here writes; it only answers.
// ═══════════════════════════════════════════════════════════════

export interface GateVerdict {
  /** Whether the move is allowed right now. */
  ok: boolean;
  /** What is missing, said plainly to the person being stopped. */
  reason?: string;
  /** The single next thing they should do about it. */
  todo?: string;
  /** Where that thing is done, so the message can offer a way there. */
  tab?: string;
}

const PASS: GateVerdict = { ok: true };

/** The four qualification questions, in the order they are asked. */
export const QUALIFICATION_FIELDS = ['bant_budget', 'bant_authority', 'bant_need', 'bant_timeline'] as const;

/** Qualification counts as answered only when all four have an answer. */
export function isQualified(lead: Pick<Lead, 'bant_budget' | 'bant_authority' | 'bant_need' | 'bant_timeline'>): boolean {
  return QUALIFICATION_FIELDS.every((f) => !!(lead as any)[f]);
}

/** Which qualification questions are still blank. */
export function missingQualification(lead: Lead): string[] {
  const NAMES: Record<string, string> = {
    bant_budget: 'Budget',
    bant_authority: 'Authority',
    bant_need: 'Need',
    bant_timeline: 'Timeline',
  };
  return QUALIFICATION_FIELDS.filter((f) => !(lead as any)[f]).map((f) => NAMES[f]);
}

/**
 * Qualification is asked from Prospect onwards. At Lead stage the enquiry has
 * not been talked to yet, so there is nothing honest to answer with.
 */
export function showsQualification(stage: CRMStage): boolean {
  return CRM_STAGES.indexOf(stage) >= CRM_STAGES.indexOf('Prospect');
}

/** Every quotation raised against a lead, wherever it is stored. */
export function quotesFor(lead: Lead, all: Quotation[] = []): Quotation[] {
  const own = (lead.quotations || []) as Quotation[];
  const global = all.filter((q) => q.lead_id === lead.id);
  const seen = new Set(own.map((q) => q.id));
  return [...own, ...global.filter((q) => !seen.has(q.id))];
}

export const hasQuotation = (lead: Lead, all?: Quotation[]) => quotesFor(lead, all).length > 0;

export const hasAcceptedQuotation = (lead: Lead, all?: Quotation[]) =>
  quotesFor(lead, all).some((q) => q.status === 'Accepted');

/** A sales order counts as delivered once it has reached the customer. */
const DELIVERED: string[] = ['Delivered', 'Installed', 'Completed'];
export const isDelivered = (lead: Lead) =>
  !!lead.sales_order && DELIVERED.includes(String(lead.sales_order.status));

// ─── Money ───────────────────────────────────────────────────

/** What the customer has committed to, from the purchase order. */
export const orderValue = (lead: Lead) => lead.purchase_order?.value || 0;

/** What has actually been banked against it. */
export const paidValue = (lead: Lead) =>
  (lead.payments || []).reduce((t, p: any) => t + (Number(p.amount) || 0), 0);

export const balanceValue = (lead: Lead) => Math.max(0, orderValue(lead) - paidValue(lead));

/** Fully paid — the condition that closes a deal on its own. */
export const isFullyPaid = (lead: Lead) => orderValue(lead) > 0 && paidValue(lead) >= orderValue(lead);

/** A deal that is finished and out of the working pipeline. */
export const isDealDone = (lead: Lead) => !!(lead as any).deal_completed;

/** Resolutions that close a deal outright when chosen. */
export const CLOSING_RESOLUTIONS = ['Full Payment Received', 'Collection Closed'];

// ─── The gate itself ─────────────────────────────────────────

/**
 * May this lead move to `toStage` right now?
 *
 * Moving backwards is always allowed — correcting a mistake must never be
 * harder than making one.
 */
export function canAdvance(
  lead: Lead,
  toStage: CRMStage,
  quotations: Quotation[] = [],
): GateVerdict {
  const from = CRM_STAGES.indexOf(lead.stage);
  const to = CRM_STAGES.indexOf(toStage);
  if (to <= from) return PASS;

  // Each rung is checked, so a jump of two stages must satisfy both.
  for (let i = from + 1; i <= to; i += 1) {
    const verdict = gateInto(CRM_STAGES[i], lead, quotations);
    if (!verdict.ok) return verdict;
  }
  return PASS;
}

/** What must be true to enter a given stage. */
function gateInto(stage: CRMStage, lead: Lead, quotations: Quotation[]): GateVerdict {
  switch (stage) {
    case 'Prospect':
      // Worth pursuing is a judgement, not a record. Nothing to prove.
      return PASS;

    case 'Approach': {
      if (isQualified(lead)) return PASS;
      const missing = missingQualification(lead);
      return {
        ok: false,
        reason: `This lead is not qualified yet — ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} still blank.`,
        todo: 'Answer all four qualification questions on the lead, then move it again.',
        tab: 'overview',
      };
    }

    case 'Negotiation': {
      if (!hasQuotation(lead, quotations)) {
        return {
          ok: false,
          reason: 'No quotation has been recorded against this lead.',
          todo: 'Raise a quotation on the Quotations tab, send it, and then choose Quote Sent.',
          tab: 'quotations',
        };
      }
      return PASS;
    }

    case 'Order': {
      if (!hasAcceptedQuotation(lead, quotations)) {
        return {
          ok: false,
          reason: 'No quotation has been accepted yet.',
          todo: 'Mark the winning quotation as Accepted on the Quotations tab, then record the purchase order.',
          tab: 'quotations',
        };
      }
      return PASS;
    }

    case 'Collection': {
      if (!lead.sales_order) {
        return {
          ok: false,
          reason: 'No sales order has been issued for this order.',
          todo: 'Record the purchase order and issue the sales order on the Orders tab.',
          tab: 'orders',
        };
      }
      if (!isDelivered(lead)) {
        return {
          ok: false,
          reason: 'This order has not been delivered yet.',
          todo: 'Set the sales order status to Delivered on the Orders tab once it has reached the customer.',
          tab: 'orders',
        };
      }
      return PASS;
    }

    default:
      return PASS;
  }
}

/**
 * Whether a chosen resolution is actually allowed to advance the stage.
 *
 * A resolution can be marked as advancing in Admin and still be refused
 * here — "Demo Completed" is the case that matters. A demo is real progress
 * and worth recording, but it is not what takes a deal into Negotiation; a
 * quotation is. Recording it keeps the history without moving the card.
 */
const NON_ADVANCING_BY_NAME: Record<string, string[]> = {
  Approach: ['Demo Completed'],
};

/**
 * Resolution names the gates recognise by name rather than by id.
 *
 * Renaming one of these does not break anything quietly — it changes what the
 * application does — so Admin warns before it happens rather than letting a
 * rename turn a rule off without telling anyone.
 */
export const RESERVED_RESOLUTION_NAMES: string[] = [
  ...CLOSING_RESOLUTIONS,
  ...Object.values(NON_ADVANCING_BY_NAME).flat(),
];

/** What depends on this name, in one line, or null if nothing does. */
export function reservedMeaning(name: string): string | null {
  if (CLOSING_RESOLUTIONS.includes(name)) {
    return 'Choosing this finishes the deal and moves it to Done Deals.';
  }
  for (const [stage, names] of Object.entries(NON_ADVANCING_BY_NAME)) {
    if (names.includes(name)) {
      return `At ${stage} this is recorded but deliberately does not advance the stage.`;
    }
  }
  return null;
}

export function resolutionAdvances(stage: CRMStage, resolutionName: string): boolean {
  return !(NON_ADVANCING_BY_NAME[stage] || []).includes(resolutionName);
}

/** Why a resolution was recorded but the lead stayed where it was. */
export function whyNotAdvancing(stage: CRMStage, resolutionName: string): string | null {
  if (resolutionAdvances(stage, resolutionName)) return null;
  if (stage === 'Approach') {
    return 'A completed demo is recorded, but it does not move the deal on its own. '
      + 'Raise a quotation and choose Quote Sent to reach Negotiation.';
  }
  return 'This resolution is recorded but does not move the stage.';
}
