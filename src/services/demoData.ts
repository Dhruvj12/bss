import { useDataStore } from './dataStore';
import { uid } from '@/utils';
import type {
  Entity, Vertical, Product, Salesperson, Lead, Quotation, Meeting,
  ChannelPartner, TargetPlan, ActivityTargetPlan, Activity, MasterItem,
} from '@/types';

/**
 * A WORKED EXAMPLE OF THE WHOLE TOOL
 *
 * Fifteen deals across two entities, four verticals and nine products, with
 * the targets they are measured against, the meetings that moved them and
 * the money that closed them.
 *
 * It is not a random scatter. Each of the fifteen sits at a deliberate point
 * so that every rule in the application has something to act on:
 *
 *   01  Lead, untouched            — nothing has happened yet
 *   02  Lead, overdue follow-up    — the calendar shows it in red
 *   03  Prospect, half qualified   — CANNOT reach Approach; the gate holds
 *   04  Prospect, fully qualified  — ready to advance
 *   05  Approach, no quotation     — CANNOT reach Negotiation
 *   06  Approach, demo completed   — recorded, and still does not advance
 *   07  Approach, quotation sent   — the one that may advance
 *   08  Negotiation, two revisions — the original is kept, never overwritten
 *   09  Negotiation, quote accepted— ready for the purchase order
 *   10  Order, SO issued           — CANNOT reach Collection until delivered
 *   11  Order, delivered           — ready to collect
 *   12  Collection, part paid      — outstanding, and ageing
 *   13  Collection, nearly paid    — one payment from closing itself
 *   14  Done, paid in full         — completed automatically
 *   15  Done, collection closed    — completed by hand
 *
 * Two of them (07 and 15) belong to the same organisation, so Customers has
 * a company with more than one deal to expand. One arrives through a channel
 * partner, so partner performance has something to report.
 *
 * Every date is relative to the day it is loaded, so the example never goes
 * stale: follow-ups that should be overdue always are.
 */

// ─── Dates, relative to now ──────────────────────────────────

const DAY = 86400000;
const iso = (d: Date) => d.toISOString();
const day = (offset: number) => {
  const d = new Date(Date.now() + offset * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const stamp = (offset: number) => iso(new Date(Date.now() + offset * DAY));

// ─── Small helpers ───────────────────────────────────────────

const base = (name: string, i: number) => ({
  id: uid(),
  name,
  is_active: true,
  sort_order: i,
  created_at: stamp(-120),
  updated_at: stamp(-120),
});

/** A quotation, with its line items priced and totalled. */
function quote(
  leadId: string, number: string, dateOffset: number, salespersonId: string,
  lines: Array<{ product: Product; qty: number; price?: number }>,
  status: Quotation['status'], revision = 0,
): Quotation {
  const items = lines.map((l) => {
    const unit = l.price ?? l.product.price;
    return {
      id: uid(),
      product_id: l.product.id,
      product_name: l.product.name,
      qty: l.qty,
      unit_price: unit,
      total: unit * l.qty,
      gst_rate: 18,
    };
  });
  const subtotal = items.reduce((t, i) => t + i.total, 0);
  const gst = Math.round(subtotal * 0.18);
  return {
    id: uid(),
    quotation_number: number,
    lead_id: leadId,
    date: day(dateOffset),
    valid_until: day(dateOffset + 30),
    salesperson_id: salespersonId,
    line_items: items,
    subtotal,
    discount_amount: 0,
    gst_amount: gst,
    total: subtotal + gst,
    revision,
    status,
    created_at: stamp(dateOffset),
    updated_at: stamp(dateOffset),
  };
}

/** One entry in the trail. Stage moves carry what is needed to undo them. */
function act(
  leadId: string, type: Activity['activity_type'], description: string,
  offset: number, metadata?: Record<string, unknown>,
): Activity {
  return {
    id: uid(),
    lead_id: leadId,
    entity_type: 'lead',
    entity_id: leadId,
    activity_type: type,
    description,
    metadata,
    created_by: '',
    created_by_name: 'Demo Data',
    created_at: stamp(offset),
  };
}

// ─── The dataset ─────────────────────────────────────────────

export interface DemoData {
  entities: Entity[];
  verticals: Vertical[];
  products: Product[];
  salespersons: Salesperson[];
  leads: Lead[];
  meetings: Meeting[];
  channels: ChannelPartner[];
  targets: TargetPlan[];
  activityTargets: ActivityTargetPlan[];
  activities: Activity[];
}

/**
 * Builds the example against the master lists already in the store, so
 * sources, industries, regions and priorities are the real ones rather than
 * invented ids that would show as blank on every screen.
 */
export function buildDemoData(masters: {
  sources: MasterItem[];
  industries: MasterItem[];
  regions: MasterItem[];
  priorities: MasterItem[];
}): DemoData {
  const byName = (list: MasterItem[], name: string) =>
    list.find((m) => m.name === name)?.id || list[0]?.id || '';

  const src = (n: string) => byName(masters.sources, n);
  const ind = (n: string) => byName(masters.industries, n);
  const reg = (n: string) => byName(masters.regions, n);
  const pri = (n: string) => byName(masters.priorities, n);

  // ── The hierarchy ──
  const eSurvey: Entity = { ...base('Altus Instruments', 0), is_default: true };
  const eLabs: Entity = { ...base('Altus Life Sciences', 1) };

  const vSurvey: Vertical = { ...base('Survey Equipment', 0), entity_id: eSurvey.id };
  const vGeo: Vertical = { ...base('Geospatial Software', 1), entity_id: eSurvey.id };
  const vLab: Vertical = { ...base('Laboratory Instruments', 2), entity_id: eLabs.id };
  const vConsum: Vertical = { ...base('Consumables & Reagents', 3), entity_id: eLabs.id };

  const P = (name: string, v: Vertical, price: number, i: number, unit = 'No.'): Product => ({
    ...base(name, i),
    vertical_id: v.id,
    price,
    gst_rate: 18,
    unit,
    hsn_code: '9015',
  });

  const pTotal = P('Total Station TS-900', vSurvey, 485000, 0);
  const pRover = P('GNSS Rover R8', vSurvey, 372000, 1);
  const pLevel = P('Auto Level AL-32', vSurvey, 48000, 2);
  const pGis = P('TerraMap GIS Suite', vGeo, 265000, 3, 'Licence');
  const pDrone = P('Survey Drone Mapper X', vGeo, 615000, 4);
  const pScope = P('Digital Microscope DM-40', vLab, 178000, 5);
  const pCentr = P('Benchtop Centrifuge C-12', vLab, 96000, 6);
  const pSpec = P('UV Spectrophotometer S-7', vLab, 342000, 7);
  const pKits = P('Reagent Kit RK-500', vConsum, 12500, 8, 'Box');

  const products = [pTotal, pRover, pLevel, pGis, pDrone, pScope, pCentr, pSpec, pKits];

  // ── The team ──
  const S = (name: string, email: string, phone: string, i: number): Salesperson => ({
    id: uid(),
    name,
    email,
    phone,
    role: 'Sales Executive',
    is_active: true,
    created_at: stamp(-120),
  });

  const spRohan = S('Rohan Choudhary', 'rohan@altus.example.in', '9876500011', 0);
  const spPriya = S('Priya Nair', 'priya@altus.example.in', '9876500022', 1);
  const spImran = S('Imran Sheikh', 'imran@altus.example.in', '9876500033', 2);
  const spMeera = S('Meera Kulkarni', 'meera@altus.example.in', '9876500044', 3);
  const salespersons = [spRohan, spPriya, spImran, spMeera];

  // ── Channel partners ──
  const cpWest: ChannelPartner = {
    id: uid(),
    organization: 'Westline Geomatics',
    contact_person: 'Sanjay Deshmukh',
    phone: '9876511122',
    email: 'sanjay@westline.example.in',
    product_ids: [pTotal.id, pRover.id],
    source_id: src('Reference'),
    status: 'Active',
    salesperson_id: spRohan.id,
    target_enquiries: 12,
    target_sales: 4500000,
    deposit: 250000,
    commission_percent: 8,
    agreement_date: day(-200),
    agreement_expiry: day(165),
    created_at: stamp(-200),
    updated_at: stamp(-30),
  };
  const cpSouth: ChannelPartner = {
    id: uid(),
    organization: 'Southern Lab Traders',
    contact_person: 'Lakshmi Iyer',
    phone: '9876511133',
    email: 'lakshmi@southernlab.example.in',
    product_ids: [pScope.id, pKits.id],
    source_id: src('Exhibition'),
    status: 'In Discussion',
    salesperson_id: spPriya.id,
    target_enquiries: 8,
    target_sales: 1800000,
    deposit: 100000,
    commission_percent: 6,
    agreement_date: day(-45),
    created_at: stamp(-45),
    updated_at: stamp(-10),
  };

  // ── The fifteen ──
  const activities: Activity[] = [];
  const leads: Lead[] = [];

  /** Every lead starts from the same skeleton; each case fills in its own. */
  const L = (o: {
    org: string; contact: string; phone: string; email: string;
    sp: Salesperson; products: Product[]; stage: Lead['stage'];
    source: string; industry: string; region: string; priority: string;
    created: number; dealName?: string;
  }): Lead => ({
    id: uid(),
    organization: o.org,
    contact_name: o.contact,
    contact_phone: o.phone,
    contact_email: o.email,
    country: 'India',
    state: 'Maharashtra',
    city: o.region,
    department: 'Procurement',
    salesperson_id: o.sp.id,
    product_ids: o.products.map((p) => p.id),
    source_id: src(o.source),
    industry_id: ind(o.industry),
    region_id: reg(o.region),
    priority_id: pri(o.priority),
    stage: o.stage,
    deal_name: o.dealName,
    bant_budget: '',
    bant_authority: '',
    bant_need: '',
    bant_timeline: '',
    created_at: stamp(o.created),
    updated_at: stamp(Math.min(o.created + 5, -1)),
  });

  /* Answers must be values the qualification dropdowns actually offer, or
     they render as an empty box. See BANT_FIELDS in the lead workspace. */
  const QUALIFIED = {
    bant_budget: 'Approved',
    bant_authority: 'Decision Maker',
    bant_need: 'Critical',
    bant_timeline: 'Immediate',
  };

  // 01 — a lead nobody has touched yet
  const l01 = L({
    org: 'Konkan Infra Projects', contact: 'Amit Deshpande', phone: '9876500101',
    email: 'amit@konkaninfra.example.in', sp: spRohan, products: [pTotal],
    stage: 'Lead', source: 'Website', industry: 'Manufacturing', region: 'Mumbai',
    priority: 'Medium', created: -6,
  });
  l01.follow_up_date = day(3);
  l01.follow_up_note = 'First call — introduce the TS-900';
  activities.push(act(l01.id, 'lead_created', `Lead created — ${l01.organization}`, -6));
  leads.push(l01);

  // 02 — overdue, and it shows red on the calendar
  const l02 = L({
    org: 'Sahyadri Constructions', contact: 'Vikram Patil', phone: '9876500102',
    email: 'vikram@sahyadri.example.in', sp: spImran, products: [pLevel, pTotal],
    stage: 'Lead', source: 'Cold Call', industry: 'Manufacturing', region: 'Pune',
    priority: 'High', created: -22,
  });
  l02.follow_up_date = day(-4);
  l02.follow_up_note = 'Chase the site drawings he promised';
  l02.resolution_code = 'Call Back - L';
  l02.last_contact_date = day(-9);
  activities.push(act(l02.id, 'lead_created', `Lead created — ${l02.organization}`, -22));
  activities.push(act(l02.id, 'call_made', 'Called — asked to call back after site visit', -9));
  leads.push(l02);

  // 03 — Prospect, half qualified. The gate holds this one.
  const l03 = L({
    org: 'Deccan Survey Services', contact: 'Meera Joshi', phone: '9876500103',
    email: 'meera@deccansurvey.example.in', sp: spRohan, products: [pTotal, pRover],
    stage: 'Prospect', source: 'Reference', industry: 'Government', region: 'Pune',
    priority: 'High', created: -30,
  });
  l03.bant_budget = 'Proposed';
  l03.bant_need = 'High';
  l03.follow_up_date = day(2);
  l03.follow_up_note = 'Get the authority and timeline answers';
  l03.resolution_code = 'Meeting Done - P';
  activities.push(act(l03.id, 'lead_created', `Lead created — ${l03.organization}`, -30));
  activities.push(act(l03.id, 'meeting_done', 'Site meeting — requirement discussed', -8));
  leads.push(l03);

  // 04 — Prospect, fully qualified, ready to move
  const l04 = L({
    org: 'Nagpur Municipal Corporation', contact: 'Sunil Kale', phone: '9876500104',
    email: 'sunil@nmc.example.in', sp: spImran, products: [pGis, pDrone],
    stage: 'Prospect', source: 'Government Tender', industry: 'Government', region: 'Mumbai',
    priority: 'High', created: -34,
  });
  Object.assign(l04, QUALIFIED);
  l04.follow_up_date = day(1);
  l04.follow_up_note = 'Ready for Approach — send the profile';
  l04.resolution_code = 'Requirement Received - P';
  activities.push(act(l04.id, 'lead_created', `Lead created — ${l04.organization}`, -34));
  activities.push(act(l04.id, 'bant_updated', 'Qualification completed — all four answered', -6));
  leads.push(l04);

  // 05 — Approach with no quotation. Cannot reach Negotiation.
  const l05 = L({
    org: 'Vidarbha Polytechnic', contact: 'Rajesh Ingle', phone: '9876500105',
    email: 'rajesh@vidarbhapoly.example.in', sp: spMeera, products: [pScope, pCentr],
    stage: 'Approach', source: 'Exhibition', industry: 'Education', region: 'Mumbai',
    priority: 'Medium', created: -40,
  });
  Object.assign(l05, QUALIFIED);
  l05.follow_up_date = day(5);
  l05.resolution_code = 'Brochure Sent - A';
  l05.follow_up_note = 'Quotation still to be raised';
  activities.push(act(l05.id, 'lead_created', `Lead created — ${l05.organization}`, -40));
  activities.push(act(l05.id, 'brochure_sent', 'Brochure emailed', -12));
  leads.push(l05);

  // 06 — Approach, demo completed. Recorded, and deliberately not advancing.
  const l06 = L({
    org: 'Pune Institute Of Technology', contact: 'Anita Rane', phone: '9876500106',
    email: 'anita@pit.example.in', sp: spMeera, products: [pSpec],
    stage: 'Approach', source: 'Reference', industry: 'Education', region: 'Pune',
    priority: 'Medium', created: -44,
  });
  Object.assign(l06, QUALIFIED);
  l06.follow_up_date = day(4);
  l06.resolution_code = 'Demo Completed - A';
  l06.follow_up_note = 'Demo went well — quotation next';
  activities.push(act(l06.id, 'lead_created', `Lead created — ${l06.organization}`, -44));
  activities.push(act(l06.id, 'demo_completed', 'Demo completed at their laboratory', -5));
  leads.push(l06);

  // 07 — Approach with a live quotation, sourced through a channel partner
  const l07 = L({
    org: 'Konkan Railway Survey Cell', contact: 'Prasad Kamat', phone: '9876500107',
    email: 'prasad@konkanrail.example.in', sp: spRohan, products: [pTotal, pRover],
    stage: 'Approach', source: 'Channel Partner', industry: 'Government', region: 'Mumbai',
    priority: 'High', created: -38, dealName: 'Track Survey Phase 1',
  });
  Object.assign(l07, QUALIFIED);
  l07.channel_partner_id = cpWest.id;
  l07.follow_up_date = day(2);
  l07.resolution_code = 'Quote Sent - A';
  l07.quotations = [quote(l07.id, 'QT-2026-201', -7, spRohan.id,
    [{ product: pTotal, qty: 2 }, { product: pRover, qty: 1 }], 'Sent')];
  activities.push(act(l07.id, 'lead_created', `Lead created — ${l07.organization}`, -38));
  activities.push(act(l07.id, 'quote_sent', 'QT-2026-201 sent', -7));
  leads.push(l07);

  // 08 — Negotiation, revised twice. Nothing is overwritten.
  const l08 = L({
    org: 'Western Geotech', contact: 'Nikhil Shah', phone: '9876500108',
    email: 'nikhil@westerngeotech.example.in', sp: spPriya, products: [pTotal, pRover],
    stage: 'Negotiation', source: 'Website', industry: 'Manufacturing', region: 'Mumbai',
    priority: 'High', created: -52,
  });
  Object.assign(l08, QUALIFIED);
  l08.follow_up_date = day(-1);
  l08.follow_up_note = 'They asked for one more revision';
  l08.resolution_code = 'Quote Revised - N';
  l08.quotations = [
    quote(l08.id, 'QT-2026-202', -20, spPriya.id, [{ product: pTotal, qty: 1 }, { product: pRover, qty: 1 }], 'Revised', 0),
    quote(l08.id, 'QT-2026-202', -12, spPriya.id, [{ product: pTotal, qty: 1 }, { product: pRover, qty: 1, price: 340000 }], 'Revised', 1),
    quote(l08.id, 'QT-2026-202', -4, spPriya.id, [{ product: pTotal, qty: 1, price: 455000 }, { product: pRover, qty: 1, price: 335000 }], 'Sent', 2),
  ];
  activities.push(act(l08.id, 'lead_created', `Lead created — ${l08.organization}`, -52));
  activities.push(act(l08.id, 'quote_sent', 'QT-2026-202 sent', -20));
  activities.push(act(l08.id, 'quote_revised', 'QT-2026-202 revised to Rev 2', -4));
  leads.push(l08);

  // 09 — Negotiation with an accepted quote, ready for the PO
  const l09 = L({
    org: 'Bharat Earth Movers Div-3', contact: 'Kiran Rao', phone: '9876500109',
    email: 'kiran@bem3.example.in', sp: spPriya, products: [pDrone, pGis],
    stage: 'Negotiation', source: 'Reference', industry: 'Defence', region: 'Bangalore',
    priority: 'High', created: -60,
  });
  Object.assign(l09, QUALIFIED);
  l09.follow_up_date = day(3);
  l09.follow_up_note = 'PO expected this week';
  l09.resolution_code = 'Verbal Yes - N';
  l09.quotations = [quote(l09.id, 'QT-2026-203', -14, spPriya.id,
    [{ product: pDrone, qty: 1 }, { product: pGis, qty: 2 }], 'Accepted')];
  activities.push(act(l09.id, 'lead_created', `Lead created — ${l09.organization}`, -60));
  activities.push(act(l09.id, 'quote_accepted', 'QT-2026-203 accepted', -3));
  leads.push(l09);

  // 10 — Order, SO issued but not delivered. Cannot reach Collection.
  const l10 = L({
    org: 'Gujarat Minerals Board', contact: 'Hetal Shah', phone: '9876500110',
    email: 'hetal@gmb.example.in', sp: spImran, products: [pTotal, pLevel],
    stage: 'Order', source: 'Government Tender', industry: 'Government', region: 'Mumbai',
    priority: 'High', created: -70, dealName: 'Mine Survey Kit',
  });
  Object.assign(l10, QUALIFIED);
  const q10 = quote(l10.id, 'QT-2026-204', -30, spImran.id,
    [{ product: pTotal, qty: 2 }, { product: pLevel, qty: 4 }], 'Accepted');
  l10.quotations = [q10];
  l10.purchase_order = {
    id: uid(), po_number: 'PO/GMB/2026/118', lead_id: l10.id, quotation_id: q10.id,
    date: day(-18), value: q10.total, status: 'Active',
    delivery_date: day(12), payment_terms: '50% Advance & 50% Against Delivery',
    created_at: stamp(-18), updated_at: stamp(-18),
  };
  l10.sales_order = {
    id: uid(), so_number: 'SO-2026-0031', lead_id: l10.id, po_id: l10.purchase_order.id,
    date: day(-15), value: q10.total, status: 'Production', delivery_date: day(12),
    created_at: stamp(-15), updated_at: stamp(-15),
  };
  l10.follow_up_date = day(6);
  l10.resolution_code = 'Production Started - O';
  activities.push(act(l10.id, 'lead_created', `Lead created — ${l10.organization}`, -70));
  activities.push(act(l10.id, 'po_received', `PO received — ${l10.purchase_order.po_number}`, -18));
  activities.push(act(l10.id, 'so_issued', 'SO-2026-0031 issued', -15));
  leads.push(l10);

  // 11 — Order, delivered. Ready to collect.
  const l11 = L({
    org: 'Coastal Aqua Research', contact: 'Deepa Menon', phone: '9876500111',
    email: 'deepa@coastalaqua.example.in', sp: spMeera, products: [pSpec, pKits],
    stage: 'Order', source: 'Exhibition', industry: 'Research', region: 'Chennai',
    priority: 'Medium', created: -75,
  });
  Object.assign(l11, QUALIFIED);
  const q11 = quote(l11.id, 'QT-2026-205', -40, spMeera.id,
    [{ product: pSpec, qty: 1 }, { product: pKits, qty: 10 }], 'Accepted');
  l11.quotations = [q11];
  l11.purchase_order = {
    id: uid(), po_number: 'PO/CAR/2026/077', lead_id: l11.id, quotation_id: q11.id,
    date: day(-28), value: q11.total, status: 'Active',
    delivery_date: day(-6), payment_terms: '30 Days Credit',
    created_at: stamp(-28), updated_at: stamp(-28),
  };
  l11.sales_order = {
    id: uid(), so_number: 'SO-2026-0032', lead_id: l11.id, po_id: l11.purchase_order.id,
    date: day(-24), value: q11.total, status: 'Delivered', delivery_date: day(-6),
    created_at: stamp(-24), updated_at: stamp(-6),
  };
  l11.follow_up_date = day(2);
  l11.follow_up_note = 'Invoice raised — chase the payment';
  l11.resolution_code = 'Delivered - O';
  activities.push(act(l11.id, 'lead_created', `Lead created — ${l11.organization}`, -75));
  activities.push(act(l11.id, 'po_received', `PO received — ${l11.purchase_order.po_number}`, -28));
  activities.push(act(l11.id, 'so_issued', 'SO-2026-0032 issued', -24));
  leads.push(l11);

  // 12 — Collection, part paid and ageing
  const l12 = L({
    org: 'Pune Metro Rail', contact: 'Sunil Kulkarni', phone: '9876500112',
    email: 'sunil@punemetro.example.in', sp: spRohan, products: [pTotal, pGis],
    stage: 'Collection', source: 'Government Tender', industry: 'Government', region: 'Pune',
    priority: 'High', created: -95, dealName: 'Corridor Survey 2026',
  });
  Object.assign(l12, QUALIFIED);
  const q12 = quote(l12.id, 'QT-2026-206', -70, spRohan.id,
    [{ product: pTotal, qty: 3 }, { product: pGis, qty: 2 }], 'Accepted');
  l12.quotations = [q12];
  l12.purchase_order = {
    id: uid(), po_number: 'PO/PMR/2026/044', lead_id: l12.id, quotation_id: q12.id,
    date: day(-58), value: q12.total, status: 'Active',
    delivery_date: day(-38), payment_terms: '50% Advance & 50% Against Delivery',
    created_at: stamp(-58), updated_at: stamp(-58),
  };
  l12.sales_order = {
    id: uid(), so_number: 'SO-2026-0028', lead_id: l12.id, po_id: l12.purchase_order.id,
    date: day(-54), value: q12.total, status: 'Delivered', delivery_date: day(-38),
    created_at: stamp(-54), updated_at: stamp(-38),
  };
  const paid12 = Math.round(q12.total * 0.45);
  l12.payments = [{
    id: uid(), lead_id: l12.id, date: day(-18), amount: paid12,
    payment_type: 'Advance', payment_mode: 'RTGS',
    reference_number: 'R2026081200341', invoice_number: 'INV/2026/0119',
    created_at: stamp(-18),
  }];
  l12.follow_up_date = day(-2);
  l12.follow_up_note = 'Balance is 40 days old — escalate';
  l12.resolution_code = 'Partial Payment - C';
  activities.push(act(l12.id, 'lead_created', `Lead created — ${l12.organization}`, -95));
  activities.push(act(l12.id, 'payment_received', `Advance received — ${paid12.toLocaleString('en-IN')}`, -18,
    { paymentId: l12.payments[0].id }));
  leads.push(l12);

  // 13 — Collection, one payment from closing itself
  const l13 = L({
    org: 'Nashik Agro Labs', contact: 'Yogesh Pawar', phone: '9876500113',
    email: 'yogesh@nashikagro.example.in', sp: spPriya, products: [pCentr, pKits],
    stage: 'Collection', source: 'Walk In', industry: 'Pharma', region: 'Mumbai',
    priority: 'Medium', created: -88,
  });
  Object.assign(l13, QUALIFIED);
  const q13 = quote(l13.id, 'QT-2026-207', -62, spPriya.id,
    [{ product: pCentr, qty: 2 }, { product: pKits, qty: 20 }], 'Accepted');
  l13.quotations = [q13];
  l13.purchase_order = {
    id: uid(), po_number: 'PO/NAL/2026/012', lead_id: l13.id, quotation_id: q13.id,
    date: day(-50), value: q13.total, status: 'Active',
    delivery_date: day(-30), payment_terms: '7 Days Credit',
    created_at: stamp(-50), updated_at: stamp(-50),
  };
  l13.sales_order = {
    id: uid(), so_number: 'SO-2026-0029', lead_id: l13.id, po_id: l13.purchase_order.id,
    date: day(-46), value: q13.total, status: 'Installed', delivery_date: day(-30),
    created_at: stamp(-46), updated_at: stamp(-30),
  };
  const paid13 = Math.round(q13.total * 0.85);
  l13.payments = [{
    id: uid(), lead_id: l13.id, date: day(-9), amount: paid13,
    payment_type: 'Partial Payment', payment_mode: 'NEFT',
    reference_number: 'N2026081900876', invoice_number: 'INV/2026/0121',
    created_at: stamp(-9),
  }];
  l13.follow_up_date = day(1);
  l13.follow_up_note = 'Final 15% due — record it to see the deal close itself';
  l13.resolution_code = 'Partial Payment - C';
  activities.push(act(l13.id, 'lead_created', `Lead created — ${l13.organization}`, -88));
  activities.push(act(l13.id, 'payment_received', `Payment received — ${paid13.toLocaleString('en-IN')}`, -9,
    { paymentId: l13.payments[0].id }));
  leads.push(l13);

  // 14 — Done, paid in full
  const l14 = L({
    org: 'Konkan Railway Survey Cell', contact: 'Prasad Kamat', phone: '9876500107',
    email: 'prasad@konkanrail.example.in', sp: spRohan, products: [pLevel],
    stage: 'Collection', source: 'Channel Partner', industry: 'Government', region: 'Mumbai',
    priority: 'Medium', created: -140, dealName: 'Levelling Kit Refresh',
  });
  Object.assign(l14, QUALIFIED);
  l14.channel_partner_id = cpWest.id;
  const q14 = quote(l14.id, 'QT-2026-198', -120, spRohan.id, [{ product: pLevel, qty: 6 }], 'Accepted');
  l14.quotations = [q14];
  l14.purchase_order = {
    id: uid(), po_number: 'PO/KRS/2026/009', lead_id: l14.id, quotation_id: q14.id,
    date: day(-110), value: q14.total, status: 'Completed',
    delivery_date: day(-95), payment_terms: '100% Advance',
    created_at: stamp(-110), updated_at: stamp(-95),
  };
  l14.sales_order = {
    id: uid(), so_number: 'SO-2026-0021', lead_id: l14.id, po_id: l14.purchase_order.id,
    date: day(-108), value: q14.total, status: 'Completed', delivery_date: day(-95),
    created_at: stamp(-108), updated_at: stamp(-95),
  };
  l14.payments = [{
    id: uid(), lead_id: l14.id, date: day(-26), amount: q14.total,
    payment_type: 'Full Payment', payment_mode: 'NEFT',
    reference_number: 'N2026051500118', invoice_number: 'INV/2026/0088',
    created_at: stamp(-26),
  }];
  l14.deal_completed = true;
  l14.deal_completed_at = stamp(-26);
  l14.resolution_code = 'Full Payment Received - C';
  activities.push(act(l14.id, 'lead_created', `Lead created — ${l14.organization}`, -140));
  activities.push(act(l14.id, 'payment_received', 'Paid in full', -26, { paymentId: l14.payments[0].id }));
  leads.push(l14);

  // 15 — Done, closed by hand with a balance written off
  const l15 = L({
    org: 'Marathwada Science College', contact: 'Sneha Kulkarni', phone: '9876500115',
    email: 'sneha@msc.example.in', sp: spMeera, products: [pScope, pKits],
    stage: 'Collection', source: 'Reference', industry: 'Education', region: 'Mumbai',
    priority: 'Low', created: -160,
  });
  Object.assign(l15, QUALIFIED);
  const q15 = quote(l15.id, 'QT-2026-190', -140, spMeera.id,
    [{ product: pScope, qty: 1 }, { product: pKits, qty: 8 }], 'Accepted');
  l15.quotations = [q15];
  l15.purchase_order = {
    id: uid(), po_number: 'PO/MSC/2026/003', lead_id: l15.id, quotation_id: q15.id,
    date: day(-132), value: q15.total, status: 'Completed',
    delivery_date: day(-118), payment_terms: '45 Days Credit',
    created_at: stamp(-132), updated_at: stamp(-118),
  };
  l15.sales_order = {
    id: uid(), so_number: 'SO-2026-0018', lead_id: l15.id, po_id: l15.purchase_order.id,
    date: day(-130), value: q15.total, status: 'Completed', delivery_date: day(-118),
    created_at: stamp(-130), updated_at: stamp(-118),
  };
  l15.payments = [{
    id: uid(), lead_id: l15.id, date: day(-120), amount: Math.round(q15.total * 0.97),
    payment_type: 'Partial Payment', payment_mode: 'Cheque',
    reference_number: 'CHQ 774120', invoice_number: 'INV/2026/0074',
    remarks: 'Balance waived by agreement — rounding on the last invoice',
    created_at: stamp(-120),
  }];
  l15.deal_completed = true;
  l15.deal_completed_at = stamp(-118);
  l15.resolution_code = 'Collection Closed - C';
  activities.push(act(l15.id, 'lead_created', `Lead created — ${l15.organization}`, -160));
  activities.push(act(l15.id, 'payment_received', 'Payment received, balance written off', -120,
    { paymentId: l15.payments[0].id }));
  leads.push(l15);

  // ── Meetings ──
  // Most are written up. One is deliberately left past its time and still
  // Scheduled, so the compulsory attendance question has something to ask
  // about the moment the example is loaded.
  const M = (o: {
    lead: Lead; type: Meeting['meeting_type']; offset: number; time: string;
    status: Meeting['status']; sp: Salesperson; purpose: string; outcome?: string;
    location?: string;
  }): Meeting => ({
    id: uid(),
    lead_id: o.lead.id,
    date: day(o.offset),
    time: o.time,
    customer_name: o.lead.organization,
    contact_person: o.lead.contact_name,
    salesperson_id: o.sp.id,
    meeting_type: o.type,
    purpose: o.purpose,
    outcome: o.outcome,
    status: o.status,
    location: o.location || 'Customer office',
    created_at: stamp(o.offset - 3),
    updated_at: stamp(o.offset),
  });

  const meetings: Meeting[] = [
    M({ lead: l03, type: 'New Prospect', offset: -8, time: '11:00', status: 'Completed', sp: spRohan,
      purpose: 'Understand the survey requirement', outcome: 'Requirement captured; budget confirmed' }),
    M({ lead: l06, type: 'New Prospect', offset: -5, time: '15:30', status: 'Completed', sp: spMeera,
      purpose: 'Spectrophotometer demo', outcome: 'Demo completed, quotation requested' }),
    M({ lead: l08, type: 'Existing Customer', offset: -4, time: '10:00', status: 'Completed', sp: spPriya,
      purpose: 'Commercial discussion on Rev 2', outcome: 'They want one further revision' }),
    // The one still owing an answer — its time has passed.
    M({ lead: l09, type: 'Existing Customer', offset: -1, time: '12:00', status: 'Scheduled', sp: spPriya,
      purpose: 'Confirm the purchase order timing' }),
    M({ lead: l04, type: 'New Prospect', offset: 2, time: '14:00', status: 'Scheduled', sp: spImran,
      purpose: 'Present the GIS suite to the committee', location: 'NMC head office' }),
    M({ lead: l11, type: 'Existing Customer', offset: 4, time: '10:30', status: 'Scheduled', sp: spMeera,
      purpose: 'Installation sign-off and payment discussion' }),
    M({ lead: l07, type: 'Channel Partner', offset: 6, time: '16:00', status: 'Scheduled', sp: spRohan,
      purpose: 'Joint visit with Westline Geomatics', location: 'Site office' }),
  ];

  // ── Targets ──
  // One plan per entity and vertical for the month in progress, so Promised
  // vs Actual has a left-hand side on every tab.
  const now = new Date();
  const mStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const mEnd = (() => {
    const e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return `${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2, '0')}-${String(e.getDate()).padStart(2, '0')}`;
  })();

  const T = (v: Vertical, entityId: string, scale: number): TargetPlan => ({
    id: uid(),
    entity_id: entityId,
    vertical_id: v.id,
    period: 'Monthly',
    start_date: mStart,
    end_date: mEnd,
    grow_pct: 5,
    new_avg_quote_value: Math.round(320000 * scale),
    new_quote_count: Math.round(12 * scale),
    exist_avg_quote_value: Math.round(260000 * scale),
    exist_quote_count: Math.round(8 * scale),
    new_avg_po_value: Math.round(300000 * scale),
    new_po_count: Math.round(5 * scale),
    exist_avg_po_value: Math.round(240000 * scale),
    exist_po_count: Math.round(4 * scale),
    new_sales_value: Math.round(1500000 * scale),
    new_sales_qty: Math.round(6 * scale),
    exist_sales_value: Math.round(960000 * scale),
    exist_sales_qty: Math.round(4 * scale),
    new_collection_value: Math.round(1300000 * scale),
    exist_collection_value: Math.round(850000 * scale),
    is_active: true,
    created_at: stamp(-20),
    updated_at: stamp(-20),
  });

  const targets = [
    T(vSurvey, eSurvey.id, 1),
    T(vGeo, eSurvey.id, 0.75),
    T(vLab, eLabs.id, 0.6),
    T(vConsum, eLabs.id, 0.35),
  ];

  const AT = (v: Vertical, entityId: string, scale: number): ActivityTargetPlan => ({
    id: uid(),
    entity_id: entityId,
    vertical_id: v.id,
    period: 'Monthly',
    start_date: mStart,
    end_date: mEnd,
    customer_grow_pct: 5,
    new_meetings: Math.round(14 * scale),
    new_calls: Math.round(45 * scale),
    new_emails: Math.round(30 * scale),
    existing_meetings: Math.round(9 * scale),
    existing_calls: Math.round(25 * scale),
    existing_emails: Math.round(18 * scale),
    channel_new_partners: 2,
    channel_partner_grow: 1,
    channel_meetings: 4,
    channel_meeting_grow: 1,
    is_active: true,
    created_at: stamp(-20),
    updated_at: stamp(-20),
  });

  const activityTargets = [
    AT(vSurvey, eSurvey.id, 1),
    AT(vLab, eLabs.id, 0.6),
  ];

  return {
    entities: [eSurvey, eLabs],
    verticals: [vSurvey, vGeo, vLab, vConsum],
    products,
    salespersons,
    leads,
    meetings,
    channels: [cpWest, cpSouth],
    targets,
    activityTargets,
    activities,
  };
}

/**
 * Replaces the operational data with the worked example.
 *
 * Configuration the user may have tuned — resolutions, payment terms, email
 * templates, document types, the master pick-lists — is deliberately left
 * alone. Only the hierarchy and the work sitting on it are replaced.
 */
export function loadDemoData(): void {
  const store = useDataStore.getState();
  const demo = buildDemoData({
    sources: store.sources,
    industries: store.industries,
    regions: store.regions,
    priorities: store.priorities,
  });

  useDataStore.setState({
    entities: demo.entities,
    verticals: demo.verticals,
    products: demo.products,
    salespersons: demo.salespersons,
    leads: demo.leads,
    meetings: demo.meetings,
    channels: demo.channels,
    targets: demo.targets,
    activityTargets: demo.activityTargets,
    activities: demo.activities,
    notifications: [],
    auditLogs: [],
    company: {
      ...store.company,
      company_name: store.company.company_name || 'Altus Instruments Pvt Ltd',
      city: store.company.city || 'Pune',
      state: store.company.state || 'Maharashtra',
      country: store.company.country || 'India',
      phone: store.company.phone || '9876500000',
      email: store.company.email || 'sales@altus.example.in',
      gstin: store.company.gstin || '27AAACA1234A1Z5',
      is_configured: true,
    },
  });
}

/** Everything operational, emptied. Configuration is left as it is. */
export function clearAllData(): void {
  useDataStore.setState({
    entities: [],
    verticals: [],
    products: [],
    salespersons: [],
    leads: [],
    meetings: [],
    channels: [],
    enquiries: [],
    targets: [],
    activityTargets: [],
    activities: [],
    notifications: [],
    auditLogs: [],
  });
}
