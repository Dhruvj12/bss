import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid, todayISO } from '@/utils';
import { derivePeriodEnd } from './targetEngine';
import {
  isFullyPaid, canAdvance, resolutionAdvances, whyNotAdvancing,
  CLOSING_RESOLUTIONS, type GateVerdict,
} from './stageGates';
import type {
  Lead, Meeting, Salesperson, Product, ChannelPartner, Enquiry,
  Resolution, MasterItem, Entity, Vertical, TargetPlan, ActivityTargetPlan, Activity, Attachment, Notification,
  AuditLog, HeatMapCell, CompanySettings, EmailSettings, User, CRMStage, PaymentTerm,
} from '@/types';
import {
  SEED_COMPANY, SEED_EMAIL, SEED_USER,
  SEED_RESOLUTIONS, SEED_INDUSTRIES, SEED_REGIONS, SEED_SOURCES, SEED_PRIORITIES,
  SEED_DEPARTMENTS, SEED_CUSTOMER_TYPES,
  SEED_BUSINESS_TYPES, SEED_BUSINESS_CATEGORIES,
} from './seedData';

interface DataState {
  // Auth
  currentUser: User | null;
  setCurrentUser: (u: User | null) => void;

  // Company config
  company: CompanySettings;
  updateCompany: (c: Partial<CompanySettings>) => void;
  emailSettings: EmailSettings;
  updateEmailSettings: (e: Partial<EmailSettings>) => void;


  // ─── Business hierarchy: Entity → Vertical → Product ──────
  entities: Entity[];
  verticals: Vertical[];

  // Master data
  industries: MasterItem[];
  regions: MasterItem[];
  sources: MasterItem[];
  priorities: MasterItem[];
  departments: MasterItem[];
  customerTypes: MasterItem[];
  businessTypes: MasterItem[];
  businessCategories: MasterItem[];
  addMasterItem: (table: MasterTable, item: MasterItem) => void;
  removeMasterItem: (table: MasterTable, id: string) => void;
  updateMasterItem: (table: MasterTable, id: string, updates: Partial<MasterItem>) => void;

  // Hierarchy CRUD — deleting an Entity cascades to its Verticals & Products
  addEntity: (e: Entity) => void;
  updateEntity: (id: string, updates: Partial<Entity>) => void;
  /** Make this the one entity the application assumes by default. */
  setDefaultEntity: (id: string) => void;
  removeEntity: (id: string) => void;
  addVertical: (v: Vertical) => void;
  updateVertical: (id: string, updates: Partial<Vertical>) => void;
  removeVertical: (id: string) => void;

  /** Bulk import from the guided Setup Masters workbook */
  importMasters: (payload: MasterImportPayload) => void;

  // Products
  products: Product[];
  addProduct: (p: Product) => void;
  updateProduct: (id: string, p: Partial<Product>) => void;
  removeProduct: (id: string) => void;

  // Salespersons
  salespersons: Salesperson[];
  addSalesperson: (s: Salesperson) => void;
  updateSalesperson: (id: string, s: Partial<Salesperson>) => void;
  removeSalesperson: (id: string) => void;

  // Resolutions
  resolutions: Resolution[];
  addResolution: (r: Resolution) => void;
  updateResolution: (id: string, r: Partial<Resolution>) => void;
  /** How many leads currently carry this resolution. */
  resolutionUsage: (id: string) => number;
  removeResolution: (id: string) => void;

  // Leads (CRM)
  leads: Lead[];
  addLead: (l: Lead) => void;
  updateLead: (id: string, updates: Partial<Lead>) => void;
  /** Close a finished deal, taking it out of the working pipeline. */
  completeDeal: (id: string, reason: string) => void;
  reopenDeal: (id: string) => void;
  removeLead: (id: string) => void;
  /** Moves a lead, if the work for the next stage has been done.
   *  Returns why not when it refuses. */
  moveLeadStage: (id: string, toStage: CRMStage, resolution: Resolution) => GateVerdict;

  // Meetings
  meetings: Meeting[];
  addMeeting: (m: Meeting) => void;
  updateMeeting: (id: string, m: Partial<Meeting>) => void;

  // Channel Partners
  channels: ChannelPartner[];
  addChannel: (c: ChannelPartner) => void;
  updateChannel: (id: string, c: Partial<ChannelPartner>) => void;

  // Enquiries
  enquiries: Enquiry[];
  addEnquiry: (e: Enquiry) => void;
  updateEnquiry: (id: string, e: Partial<Enquiry>) => void;

  // Target plans — one per Entity + Vertical + Period
  targets: TargetPlan[];
  addTarget: (t: TargetPlan) => void;
  updateTarget: (id: string, t: Partial<TargetPlan>) => void;
  removeTarget: (id: string) => void;
  /** Insert or update the single plan for an Entity + Vertical + Period. */
  saveTargetPlan: (plan: TargetPlan) => TargetPlan;

  // Activity (meeting) target plans — planned separately from sales targets
  activityTargets: ActivityTargetPlan[];
  saveActivityPlan: (plan: ActivityTargetPlan) => ActivityTargetPlan;
  removeActivityPlan: (id: string) => void;

  // Activities
  activities: Activity[];
  addActivity: (a: Activity) => void;
  /** Put back what one recorded action did, where that is possible. */
  canUndoActivity: (a: Activity) => boolean;
  undoActivity: (activityId: string) => { ok: boolean; reason?: string };

  // Notifications
  notifications: Notification[];
  addNotification: (n: Notification) => void;
  markNotificationRead: (id: string) => void;
  markAllRead: () => void;

  // Audit
  auditLogs: AuditLog[];
  addAuditLog: (log: AuditLog) => void;

  // Heat Map
  heatmapCells: HeatMapCell[];
  updateHeatmapCell: (customerName: string, productId: string, value: HeatMapCell['value']) => void;

  // Email Templates
  emailTemplates: any[];
  addEmailTemplate: (t: any) => void;
  updateEmailTemplate: (id: string, t: any) => void;
  removeEmailTemplate: (id: string) => void;

  // Notes
  notes: any[];
  addNote: (n: any) => void;
  updateNote: (id: string, updates: any) => void;
  deleteNote: (id: string) => void;
  togglePinNote: (id: string) => void;

  // Call Logs
  callLogs: any[];
  addCallLog: (c: any) => void;

  // Payment Terms
  paymentTerms: PaymentTerm[];
  addPaymentTerm: (pt: PaymentTerm) => void;
  updatePaymentTerm: (id: string, pt: Partial<PaymentTerm>) => void;
  removePaymentTerm: (id: string) => void;

  // Auto Numbering
  autoNumbers: Record<string, any>;
  getNextNumber: (type: string) => string;

  // Favorites
  favorites: any[];
  toggleFavorite: (entityType: string, entityId: string, label: string) => void;
  isFavorite: (entityType: string, entityId: string) => boolean;

  // Correspondence
  correspondence: any[];
  addCorrespondence: (c: any) => void;

  // Attachments uploaded directly in a record's Files section
  attachments: Attachment[];
  addAttachment: (a: Attachment) => void;
  removeAttachment: (id: string) => void;

  // Company Documents
  documentSlots: DocumentSlot[];
  /** Creates the slot, its email template and its Correspondence button. */
  addDocumentSlot: (label: string, usage?: string) => DocumentSlot;
  updateDocumentSlot: (id: string, patch: Partial<DocumentSlot>) => void;
  /** Removes the slot, anything filed under it, and its template. */
  removeDocumentSlot: (id: string) => void;

  companyDocuments: any[];
  addCompanyDocument: (d: any) => void;
  updateCompanyDocument: (id: string, patch: any) => void;
  removeCompanyDocument: (id: string) => void;

  // Archive / Soft Delete
  archivedLeads: Lead[];
  archiveLead: (id: string) => void;
  restoreLead: (id: string) => void;

  // Comments
  comments: Array<{ id: string; lead_id: string; text: string; author: string; created_at: string }>;
  addComment: (leadId: string, text: string) => void;
  deleteComment: (id: string) => void;

  // Bulk Actions
  bulkUpdateStage: (ids: string[], stage: CRMStage) => void;
  bulkAssign: (ids: string[], salespersonId: string) => void;

  // Merge
  mergeLeads: (keepId: string, mergeId: string) => void;

  // Import History
  importHistory: Array<{ id: string; entity: string; count: number; date: string; status: string }>;
  addImportRecord: (record: any) => void;

  // Reset
  resetToSeed: () => void;
}

/** The entity that mirrors the company itself, created from Company Details. */
export const COMPANY_ENTITY_ID = 'entity-company';

export type MasterTable =
  | 'industries' | 'regions' | 'sources' | 'priorities'
  | 'departments' | 'customerTypes' | 'businessTypes' | 'businessCategories';

/** Shape produced by the guided Setup Masters workbook parser.
 *  Applied in strict hierarchy order: Entities → Verticals → Products → everything else. */
export interface MasterImportPayload {
  /** Sheet 1 of the setup workbook — applied before anything else, because
   *  naming the company also registers it as the first entity. */
  company?: Partial<CompanySettings>;
  entities?: Entity[];
  verticals?: Vertical[];
  products?: Product[];
  salespersons?: Salesperson[];
  paymentTerms?: PaymentTerm[];
  channels?: ChannelPartner[];
  masters?: Partial<Record<MasterTable, MasterItem[]>>;
}

/** Upsert imported rows onto existing rows, matching case-insensitively on name.
 *  Re-uploading the workbook updates records instead of duplicating them. */
function mergeByName<T extends { id: string; name: string }>(existing: T[], incoming: T[]): T[] {
  const out = [...existing];
  incoming.forEach((row) => {
    const key = String(row.name || '').trim().toLowerCase();
    if (!key) return;
    const at = out.findIndex((x) => String(x.name || '').trim().toLowerCase() === key);
    if (at >= 0) out[at] = { ...out[at], ...row, id: out[at].id };
    else out.push(row);
  });
  return out;
}

/**
 * v1 → v2 migration: introduce the Entity → Vertical → Product hierarchy.
 *
 * In v1 Verticals were a flat list of names and Products hung off a Category.
 * We seed the Entities, attach every existing Vertical to one, re-point every
 * Product at a Vertical by its old vertical name, and drop Category entirely.
 * Exported so the behaviour can be exercised directly.
 */
export function migrateToHierarchy(persisted: any, version: number): any {
  if (!persisted || version >= 2) return persisted;
  const stamp = new Date().toISOString();
  const seeds = initialState();

  // 1. Entities — seed the standard set if none exist.
  const entities: Entity[] = (persisted.entities?.length ? persisted.entities : seeds.entities);
  const defaultEntityId = entities[0]?.id || 'ent-default';

  // 2. Verticals — keep the user's names, attach each to an Entity.
  const legacyVerticals: any[] = persisted.verticals || [];
  const verticals: Vertical[] = legacyVerticals.length
    ? legacyVerticals.map((v: any, i: number) => ({
        ...v,
        entity_id: v.entity_id || defaultEntityId,
        is_active: v.is_active ?? true,
        sort_order: v.sort_order ?? i,
        created_at: v.created_at || stamp,
        updated_at: stamp,
      }))
    : seeds.verticals;

  const byName = new Map(verticals.map((v) => [v.name.trim().toLowerCase(), v.id]));
  const fallbackVerticalId = verticals[0]?.id || '';

  // 3. Products — drop category_id, resolve the old vertical name → vertical_id.
  const products: Product[] = (persisted.products || []).map((p: any) => {
    const { category_id, category, vertical, ...rest } = p;
    return {
      ...rest,
      vertical_id: p.vertical_id || byName.get(String(vertical || '').trim().toLowerCase()) || fallbackVerticalId,
      dealer_discount_percent: p.dealer_discount_percent ?? 0,
      discount_percent: p.discount_percent ?? 0,
      description: p.description ?? '',
    };
  });

  // 4. Targets — stamp existing targets onto the hierarchy so they stay visible.
  const targets = (persisted.targets || []).map((t: any) => ({
    ...t,
    entity_id: t.entity_id || defaultEntityId,
    vertical_id: t.vertical_id || fallbackVerticalId,
  }));

  const { categories, ...rest } = persisted; // Category is removed completely
  return {
    ...rest,
    entities,
    verticals,
    products,
    targets,
    businessTypes: persisted.businessTypes?.length ? persisted.businessTypes : seeds.businessTypes,
    businessCategories: persisted.businessCategories?.length ? persisted.businessCategories : seeds.businessCategories,
  };
}

/**
 * v2 → v3: targets become TargetPlan rows.
 *
 * Old targets were per-tab rows (Sales Totality / Sales Break Up / Meetings)
 * holding a flat field soup. They collapse into one plan per Entity + Vertical
 * + Period carrying the four planned functions, with promised quote/PO values
 * split into an average × a count so the new tabs can express them.
 */
export function migrateTargetPlans(persisted: any, version: number): any {
  if (!persisted || version >= 3) return persisted;
  const stamp = new Date().toISOString();

  const normalisePeriod = (p: unknown): TargetPlan['period'] => {
    const s = String(p || 'Monthly').toLowerCase();
    if (s.startsWith('week')) return 'Weekly';
    if (s.startsWith('quarter')) return 'Quarterly';
    if (s.startsWith('year')) return 'Yearly';
    return 'Monthly';
  };
  const n = (v: unknown) => Number(v) || 0;

  // Collapse every legacy row for the same Entity + Vertical + Period.
  const byKey = new Map<string, TargetPlan>();
  (persisted.targets || []).forEach((t: any) => {
    const entity_id = t.entity_id || '';
    const vertical_id = t.vertical_id || '';
    if (!entity_id || !vertical_id) return; // cannot be placed in the hierarchy
    const period = normalisePeriod(t.period);
    const key = `${entity_id}|${vertical_id}|${period}`;

    const quoteCount = n(t.quote_count) || n(t.new_quote_count) + n(t.exist_quote_count);
    const quoteValue = n(t.quote_value) || n(t.new_quote_value) + n(t.exist_quote_value);
    const poCount = n(t.po_count) || n(t.new_po_count) + n(t.exist_po_count);
    const poValue = n(t.po_value) || n(t.new_po_value) + n(t.exist_po_value);

    const existing = byKey.get(key);
    const merged: TargetPlan = {
      id: existing?.id || t.id || uid(),
      entity_id, vertical_id, period,
      start_date: existing?.start_date || t.start_date || stamp.slice(0, 10),
      end_date: '',
      grow_pct: existing?.grow_pct || n(t.grow_pct),
      // A legacy total is expressed as one average × the planned count.
      // Older data was not split by customer segment, so it lands on the
      // new-customer side for the user to reapportion.
      new_avg_quote_value: (existing?.new_avg_quote_value || 0) + (quoteCount > 0 ? Math.ceil(quoteValue / quoteCount) : quoteValue),
      new_quote_count: (existing?.new_quote_count || 0) + quoteCount,
      exist_avg_quote_value: 0, exist_quote_count: 0,
      new_avg_po_value: (existing?.new_avg_po_value || 0) + (poCount > 0 ? Math.ceil(poValue / poCount) : poValue),
      new_po_count: (existing?.new_po_count || 0) + poCount,
      exist_avg_po_value: 0, exist_po_count: 0,
      new_sales_value: (existing?.new_sales_value || 0) + (n(t.sales) || n(t.promised_value)),
      new_sales_qty: (existing?.new_sales_qty || 0) + n(t.promised_qty),
      exist_sales_value: 0, exist_sales_qty: 0,
      new_collection_value: (existing?.new_collection_value || 0) + n(t.collection),
      exist_collection_value: 0,
      is_active: true,
      created_at: existing?.created_at || t.created_at || stamp,
      updated_at: stamp,
    };
    merged.end_date = derivePeriodEnd(merged.start_date, merged.period);
    byKey.set(key, merged);
  });

  return { ...persisted, targets: Array.from(byKey.values()) };
}

/**
 * v3 → v4: targets split into new-customer and existing-customer halves,
 * and channel partner targets move to a fixed grow number.
 *
 * A single figure from before cannot be attributed to one segment or the
 * other, so it is carried into the new-customer side and the existing side
 * starts empty — the user can then split it as they mean it.
 */
export function migrateSegments(persisted: any, version: number): any {
  if (!persisted || version >= 4) return persisted;
  const n = (v: unknown) => Number(v) || 0;

  const targets = (persisted.targets || []).map((t: any) => {
    if (t.new_avg_quote_value !== undefined) return t;   // already split
    const {
      avg_quote_value, quote_count, avg_po_value, po_count,
      sales_value, sales_qty, collection_value, ...rest
    } = t;
    return {
      ...rest,
      new_avg_quote_value: n(avg_quote_value), new_quote_count: n(quote_count),
      exist_avg_quote_value: 0, exist_quote_count: 0,
      new_avg_po_value: n(avg_po_value), new_po_count: n(po_count),
      exist_avg_po_value: 0, exist_po_count: 0,
      new_sales_value: n(sales_value), new_sales_qty: n(sales_qty),
      exist_sales_value: 0, exist_sales_qty: 0,
      new_collection_value: n(collection_value), exist_collection_value: 0,
    };
  });

  const activityTargets = (persisted.activityTargets || []).map((a: any) => ({
    ...a,
    channel_partner_grow: n(a.channel_partner_grow),
    channel_meeting_grow: n(a.channel_meeting_grow),
  }));

  // Only one target per Entity + Vertical survives; keep the most recent.
  const dedupe = <T extends { entity_id: string; vertical_id: string; updated_at?: string }>(rows: T[]) => {
    const byKey = new Map<string, T>();
    rows.forEach((r) => {
      const k = `${r.entity_id}|${r.vertical_id}`;
      const prev = byKey.get(k);
      if (!prev || (r.updated_at || '') > (prev.updated_at || '')) byKey.set(k, r);
    });
    return Array.from(byKey.values());
  };

  return { ...persisted, targets: dedupe(targets), activityTargets: dedupe(activityTargets) };
}

/**
 * v4 → v5: channel partners saved under the wrong field names.
 *
 * The Channel Partner workspace used to write `company_name` and
 * `contact_name`, while the type — and every dropdown, report and meeting
 * log that reads a partner — uses `organization` and `contact_person`. A
 * partner added from the workspace therefore appeared as a blank row
 * everywhere else. The workspace now writes the canonical fields; this
 * repairs anything already saved the old way.
 */
export function migrateChannelPartnerNames(persisted: any, version: number): any {
  if (!persisted || version >= 5) return persisted;
  const channels = (persisted.channels || []).map((c: any) => {
    const { company_name, contact_name, ...rest } = c;
    return {
      ...rest,
      organization: c.organization || company_name || '',
      contact_person: c.contact_person || contact_name || '',
    };
  });
  return { ...persisted, channels };
}

/**
 * Leads created before the lead form offered a salesperson were stamped with
 * a hardcoded `s1`, which never existed — the salesperson list starts empty.
 * Those leads could therefore never be found by any salesperson filter. The
 * phantom is cleared so they read as what they are: unassigned, and ready to
 * be given an owner.
 *
 * Any lead whose salesperson_id does not match a real salesperson is cleared,
 * so this also repairs leads left pointing at someone since deleted.
 */
export function migratePhantomSalespersons(persisted: any, version: number): any {
  if (!persisted || version >= 6) return persisted;
  const real = new Set((persisted.salespersons || []).map((s: any) => s.id));
  const leads = (persisted.leads || []).map((l: any) =>
    l.salesperson_id && !real.has(l.salesperson_id) ? { ...l, salesperson_id: '' } : l);
  return { ...persisted, leads };
}

/**
 * A kind of document the company keeps, and the email that carries it.
 *
 * These used to be a fixed list in the Admin screen, with a second fixed
 * list of send buttons in the lead's Correspondence tab. They are one list
 * now, held here: add a kind and its send button appears, rename it and both
 * screens follow, remove it and it leaves both.
 */
export interface DocumentSlot {
  id: string;
  /** Stable key, also the email template's category. Never changes. */
  key: string;
  label: string;
  /** What this document is for, in one line. */
  usage: string;
  /** Whether a send button appears for it on a lead's Correspondence tab. */
  in_correspondence: boolean;
  created_at: string;
}

/**
 * The kinds every business here starts with.
 *
 * Company Logo, Presentation and Quotation Template were removed: a logo is
 * branding rather than a document to send, and the other two duplicated what
 * the application already generates.
 */
export const DEFAULT_DOCUMENT_SLOTS: DocumentSlot[] = [
  { id: 'ds1', key: 'brochure', label: 'Brochure', usage: 'Sent with the Product Brochure email.', in_correspondence: true, created_at: '' },
  { id: 'ds2', key: 'intro', label: 'Intro Mail Template', usage: 'The wording the Introduction email starts from.', in_correspondence: true, created_at: '' },
  { id: 'ds3', key: 'company_profile', label: 'Company Profile', usage: 'Sent with the Introduction and Company Profile emails.', in_correspondence: true, created_at: '' },
  { id: 'ds4', key: 'proposal', label: 'Proposal Template', usage: 'Sent with the Proposal email.', in_correspondence: true, created_at: '' },
  { id: 'ds5', key: 'price_list', label: 'Price List', usage: 'Sent with the Quotation email.', in_correspondence: true, created_at: '' },
  { id: 'ds6', key: 'catalogue', label: 'Product Catalogue', usage: 'Sent with the Product Brochure email.', in_correspondence: true, created_at: '' },
];

/** The default body for a document kind that has just been created. */
export function defaultDocumentEmail(label: string): { subject: string; body: string } {
  return {
    subject: `${label} — {{Company}}`,
    body: `Dear {{CustomerName}},

Thank you for your interest.

Please find our ${label.toLowerCase()} at the link below. It opens directly in your browser and can be downloaded from there.

{{DocumentLink}}

Do let us know if you would like anything explained in more detail, or if you would prefer it in another format.

Warm regards,
{{Salesperson}}
{{Company}}`,
  };
}

/**
 * The payment terms every business here starts with.
 *
 * Kept out here rather than inside `initialState` so that a store saved
 * before they existed can be repaired against exactly the same list.
 */
export const DEFAULT_PAYMENT_TERMS: import('@/types').PaymentTerm[] = [
  { id: 'pt1', name: '100% Advance', milestones: [{ id: 'm1', description: 'Full advance', percentage: 100, due_days: 0, sequence: 1 }], is_default: false, is_active: true, created_at: new Date().toISOString() },
  { id: 'pt2', name: '50% Advance & 50% Against Delivery', milestones: [{ id: 'm2', description: '50% advance', percentage: 50, due_days: 0, sequence: 1 }, { id: 'm3', description: '50% on delivery', percentage: 50, due_days: 0, sequence: 2 }], is_default: true, is_active: true, created_at: new Date().toISOString() },
  { id: 'pt3', name: '100% Against Delivery', milestones: [{ id: 'm4', description: 'Full on delivery', percentage: 100, due_days: 0, sequence: 1 }], is_default: false, is_active: true, created_at: new Date().toISOString() },
  { id: 'pt4', name: '7 Days Credit', milestones: [{ id: 'm5', description: 'Net 7', percentage: 100, due_days: 7, sequence: 1 }], is_default: false, is_active: true, created_at: new Date().toISOString() },
  { id: 'pt5', name: '30 Days Credit', milestones: [{ id: 'm6', description: 'Net 30', percentage: 100, due_days: 30, sequence: 1 }], is_default: false, is_active: true, created_at: new Date().toISOString() },
  { id: 'pt6', name: '45 Days Credit', milestones: [{ id: 'm7', description: 'Net 45', percentage: 100, due_days: 45, sequence: 1 }], is_default: false, is_active: true, created_at: new Date().toISOString() },
  { id: 'pt7', name: '60 Days Credit', milestones: [{ id: 'm8', description: 'Net 60', percentage: 100, due_days: 60, sequence: 1 }], is_default: false, is_active: true, created_at: new Date().toISOString() },
  { id: 'pt8', name: '90 Days Credit', milestones: [{ id: 'm9', description: 'Net 90', percentage: 100, due_days: 90, sequence: 1 }], is_default: false, is_active: true, created_at: new Date().toISOString() },
  { id: 'pt9', name: '120 Days Credit', milestones: [{ id: 'm10', description: 'Net 120', percentage: 100, due_days: 120, sequence: 1 }], is_default: false, is_active: true, created_at: new Date().toISOString() },
];

/**
 * The standard payment terms, put back.
 *
 * The nine terms every business here starts with are part of `initialState`,
 * so a fresh installation has them — but a store that was saved before, or
 * had them cleared out while the screen was being worked on, keeps whatever
 * it last held. This puts back any that are missing, matched on name so a
 * term the user has edited or renamed is never duplicated or overwritten.
 */
/** A term the store owns outright — milestones included. */
const copyTerm = (t: import('@/types').PaymentTerm): import('@/types').PaymentTerm =>
  ({ ...t, milestones: t.milestones.map((m) => ({ ...m })) });

/**
 * Document kinds, for a store saved before they were a list.
 *
 * Also drops the three that were removed — Company Logo, Presentation and
 * Quotation Template — from anything filed under them, since there is no
 * longer a screen that would show them.
 */
export function migrateDocumentSlots(persisted: any, version: number): any {
  if (!persisted || version >= 8) return persisted;
  const gone = new Set(['Company Logo', 'Presentation', 'Quotation Template']);
  const documentSlots = persisted.documentSlots?.length
    ? persisted.documentSlots
    : DEFAULT_DOCUMENT_SLOTS.map((d) => ({ ...d, created_at: new Date().toISOString() }));
  return {
    ...persisted,
    documentSlots,
    companyDocuments: (persisted.companyDocuments || []).filter((d: any) => !gone.has(d.category || d.name)),
  };
}

export function migrateDefaultPaymentTerms(persisted: any, version: number): any {
  if (!persisted || version >= 7) return persisted;
  const have = new Set((persisted.paymentTerms || []).map((t: any) => String(t.name).toLowerCase()));
  const missing = DEFAULT_PAYMENT_TERMS.filter((t) => !have.has(t.name.toLowerCase())).map(copyTerm);
  if (!missing.length) return persisted;
  const terms = [...(persisted.paymentTerms || []), ...missing];
  // Something has to be the default, or every quotation starts with nothing.
  if (!terms.some((t: any) => t.is_default)) {
    const pick = terms.find((t: any) => t.name === '50% Advance & 50% Against Delivery') || terms[0];
    if (pick) pick.is_default = true;
  }
  return { ...persisted, paymentTerms: terms };
}

/**
 * A brand-new installation.
 *
 * Everything the setup wizard asks for is empty — company, entities,
 * verticals, products, salespersons — and so is every piece of operational
 * data. Only the configuration a business would otherwise have to retype
 * before the application could work is pre-filled: stage resolutions, the
 * master pick-lists, payment terms and email templates. All are editable
 * under Admin → Configuration.
 */
function initialState() {
  return {
    currentUser: SEED_USER,
    company: SEED_COMPANY,
    emailSettings: SEED_EMAIL,
    entities: [] as Entity[],
    verticals: [] as Vertical[],
    industries: SEED_INDUSTRIES,
    regions: SEED_REGIONS,
    sources: SEED_SOURCES,
    priorities: SEED_PRIORITIES,
    departments: SEED_DEPARTMENTS,
    customerTypes: SEED_CUSTOMER_TYPES,
    businessTypes: SEED_BUSINESS_TYPES,
    businessCategories: SEED_BUSINESS_CATEGORIES,
    products: [] as Product[],
    salespersons: [] as Salesperson[],
    resolutions: SEED_RESOLUTIONS,
    leads: [] as Lead[],
    meetings: [] as Meeting[],
    channels: [] as ChannelPartner[],
    enquiries: [] as Enquiry[],
    targets: [] as TargetPlan[],
    activityTargets: [] as ActivityTargetPlan[],
    activities: [] as Activity[],
    notifications: [] as Notification[],
    auditLogs: [] as AuditLog[],
    heatmapCells: [] as HeatMapCell[],
    emailTemplates: [
      {
        id: 'et1', name: 'Introduction Email', category: 'intro',
        subject: 'Introducing {{Salesperson}} — Partnering with {{Company}}',
        body: `Dear {{CustomerName}},

Greetings from our team!

We are writing to introduce ourselves and to explore a potential partnership with {{Company}}. Having reviewed your line of work, we believe our offerings can add meaningful value to your operations.

Attached with this email, please find our company profile and product brochure for your reference. We would welcome the opportunity to schedule a short call at your convenience to understand your requirements in greater detail and demonstrate how we can support your team.

Please let us know a suitable time, and we will align accordingly.

Looking forward to hearing from you.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      {
        id: 'et2', name: 'Product Brochure', category: 'brochure',
        subject: 'Product Brochure — {{Product}} for {{Company}}',
        body: `Dear {{CustomerName}},

Thank you for expressing interest in our products.

Please find attached the detailed brochure for {{Product}}, covering technical specifications, key features, use cases, and application areas. We have carefully curated this material based on the requirements you shared.

Should you have any questions or would like a product demonstration, please do not hesitate to reach out. We would be happy to arrange either an in-person visit or a virtual walkthrough at a time that works best for you.

Awaiting your response.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Product}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      {
        id: 'et3', name: 'Company Profile', category: 'company_profile',
        subject: 'Company Profile — {{Company}}',
        body: `Dear {{CustomerName}},

Thank you for your time and interest.

As requested, please find attached our detailed company profile. It provides an overview of our history, capabilities, product portfolio, key clientele, and after-sales infrastructure. We have built our reputation over the years by focusing on quality, reliability, and long-term partnerships.

We are confident that our capabilities align well with the requirements of {{Company}}, and we look forward to demonstrating the same in the near future.

Please feel free to revert with any queries.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      {
        id: 'et4', name: 'Quotation Mail', category: 'quotation',
        subject: 'Quotation {{QuotationNo}} — {{Product}} — {{Company}}',
        body: `Dear {{CustomerName}},

Thank you for your enquiry regarding {{Product}}.

Please find attached our formal quotation {{QuotationNo}} dated {{Date}} for your kind consideration. The quotation includes itemised pricing, applicable taxes, payment terms, and delivery timelines.

Key points:
• Quotation Reference: {{QuotationNo}}
• Total Value: {{Amount}}
• Validity: 30 days from the date above
• Payment: As per attached terms

Kindly review at your convenience. Should you require any modifications, clarifications, or a revised commercial proposal, please let us know and we will act on the same promptly. We are happy to schedule a call to discuss any point in detail.

We look forward to the opportunity of serving {{Company}}.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Product}}', '{{QuotationNo}}', '{{Amount}}', '{{Date}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      {
        id: 'et5', name: 'Follow-Up Email', category: 'follow_up',
        subject: 'Following up on our conversation — {{Company}}',
        body: `Dear {{CustomerName}},

I hope this email finds you well.

I am writing to follow up on our recent discussion regarding {{Product}}. I wanted to check in and see if you have had a chance to review the material we shared and whether there is any additional information we can provide to assist your decision.

We understand that these decisions require careful evaluation, and we are more than happy to answer any questions your team may have — whether commercial, technical, or logistical.

If it would be helpful, I would be glad to schedule a short call at your convenience.

Looking forward to your response.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Product}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      {
        id: 'et6', name: 'Proposal Mail', category: 'proposal',
        subject: 'Proposal — {{Product}} for {{Company}}',
        body: `Dear {{CustomerName}},

Following our discussions, please find attached our detailed proposal for {{Product}}, tailored specifically for {{Company}}.

The proposal outlines the recommended solution, scope of supply, commercial terms, warranty coverage, and after-sales support. We have taken care to align it with the requirements you shared, and we believe it presents a strong value proposition for your organisation.

We would be happy to walk you through the proposal in a call and address any queries you may have. Please let us know a convenient time.

Awaiting your feedback.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Product}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      {
        id: 'et7', name: 'Payment Reminder', category: 'payment',
        subject: 'Gentle Reminder — Outstanding Payment for {{Company}}',
        body: `Dear {{CustomerName}},

We hope you are doing well.

This is a gentle reminder regarding the outstanding balance of {{Amount}} against your order with us. As per our records, this amount is currently due for settlement.

We would greatly appreciate it if the payment could be processed at the earliest, and kindly share the payment confirmation once done so that we can update our records accordingly.

If the payment has already been made, please ignore this email and share the transaction details for our reconciliation.

For any clarifications or queries regarding invoices, please feel free to reach out.

Thank you for your continued support.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Amount}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      {
        id: 'et8', name: 'Thank You Mail', category: 'thank_you',
        subject: 'Thank You for Your Order — {{Company}}',
        body: `Dear {{CustomerName}},

Thank you very much for placing your order with us — it is a privilege to serve {{Company}}.

We assure you of our best services throughout the order lifecycle — from production and dispatch to installation and after-sales support. Our team will keep you updated at every key milestone.

Should you require any assistance in the interim, please do not hesitate to reach out. We remain committed to delivering an experience that meets and exceeds your expectations.

Once again, thank you for your trust and confidence.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
      {
        id: 'et9', name: 'Reminder — Follow Up', category: 'reminder',
        subject: 'Reminder — Awaiting Your Response — {{Company}}',
        body: `Dear {{CustomerName}},

I am writing to gently remind you of our previous correspondence regarding {{Product}}. We understand you must have a busy schedule, but we would greatly value your feedback at your earliest convenience.

Please let us know if any additional information is required from our end to help you take a decision.

Looking forward to hearing from you.

Warm regards,
{{Salesperson}}`,
        variables: ['{{CustomerName}}', '{{Company}}', '{{Product}}', '{{Salesperson}}'],
        is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      },
    ] as import('@/types').EmailTemplate[],
    paymentTerms: DEFAULT_PAYMENT_TERMS.map(copyTerm),
  };
}

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      ...initialState(),

      // Auth
      setCurrentUser: (u) => set({ currentUser: u }),

      // Company.
      // The company itself is a business entity, so naming it registers it as
      // one. A business with no separate entities is then already set up, and
      // renaming the company renames that entity rather than adding another.
      updateCompany: (c) => set((s) => {
        const company = { ...s.company, ...c, updated_at: new Date().toISOString() };
        const name = (company.company_name || '').trim();
        if (!name) return { company };

        const entities = s.entities || [];
        const stamp = new Date().toISOString();
        const auto = entities.find((e) => e.id === COMPANY_ENTITY_ID);

        if (auto) {
          if (auto.name === name) return { company };
          return {
            company,
            entities: entities.map((e) => (e.id === COMPANY_ENTITY_ID ? { ...e, name, updated_at: stamp } : e)),
          };
        }
        // Someone may already have created an entity with this name by hand.
        if (entities.some((e) => e.name.trim().toLowerCase() === name.toLowerCase())) return { company };

        return {
          company,
          entities: [{
            id: COMPANY_ENTITY_ID, name, is_active: true, sort_order: -1,
            // Your own company is the sensible default until you say otherwise.
            is_default: !entities.some((e) => e.is_default),
            created_at: stamp, updated_at: stamp,
          }, ...entities],
        };
      }),
      updateEmailSettings: (e) => set((s) => ({ emailSettings: { ...s.emailSettings, ...e, updated_at: new Date().toISOString() } })),


      // Master data generic CRUD
      addMasterItem: (table, item) =>
        set((s) => ({ [table]: [...(s[table] || []), item] } as Pick<DataState, typeof table>)),
      removeMasterItem: (table, id) =>
        set((s) => ({ [table]: (s[table] || []).filter((x: MasterItem) => x.id !== id) } as Pick<DataState, typeof table>)),
      updateMasterItem: (table, id, updates) =>
        set((s) => ({
          [table]: (s[table] || []).map((x: MasterItem) => (x.id === id ? { ...x, ...updates } : x)),
        } as Pick<DataState, typeof table>)),

      // ─── Hierarchy: Entities ────────────────────────────────
      // The very first entity is the default one, so a business with a single
      // entity never has to think about defaults at all.
      addEntity: (e) => set((s) => {
        const existing = s.entities || [];
        return { entities: [...existing, existing.length === 0 ? { ...e, is_default: true } : e] };
      }),
      updateEntity: (id, updates) =>
        set((s) => ({ entities: (s.entities || []).map((e) => (e.id === id ? { ...e, ...updates, updated_at: new Date().toISOString() } : e)) })),
      // Only ever one default: naming a new one clears the old.
      setDefaultEntity: (id) =>
        set((s) => ({
          entities: (s.entities || []).map((e) => ({
            ...e,
            is_default: e.id === id,
            updated_at: e.is_default || e.id === id ? new Date().toISOString() : e.updated_at,
          })),
        })),
      // Removing an Entity removes every Vertical beneath it, and every Product
      // beneath those Verticals — the hierarchy is never left with orphans.
      removeEntity: (id) =>
        set((s) => {
          const doomedVerticals = (s.verticals || []).filter((v) => v.entity_id === id).map((v) => v.id);
          const left = (s.entities || []).filter((e) => e.id !== id);
          // Deleting the default hands the badge to whatever is left, so the
          // application is never without a default entity.
          if (left.length && !left.some((e) => e.is_default)) left[0] = { ...left[0], is_default: true };
          return {
            entities: left,
            verticals: (s.verticals || []).filter((v) => v.entity_id !== id),
            products: s.products.filter((p) => !doomedVerticals.includes(p.vertical_id)),
            targets: s.targets.filter((t) => t.entity_id !== id),
          };
        }),

      // ─── Hierarchy: Verticals ───────────────────────────────
      addVertical: (v) => set((s) => ({ verticals: [...(s.verticals || []), v] })),
      updateVertical: (id, updates) =>
        set((s) => ({ verticals: (s.verticals || []).map((v) => (v.id === id ? { ...v, ...updates, updated_at: new Date().toISOString() } : v)) })),
      removeVertical: (id) =>
        set((s) => ({
          verticals: (s.verticals || []).filter((v) => v.id !== id),
          products: s.products.filter((p) => p.vertical_id !== id),
          targets: s.targets.filter((t) => t.vertical_id !== id),
        })),

      // ─── Guided Setup Masters import ────────────────────────
      // Applied strictly top-down so Verticals can resolve their Entity and
      // Products can resolve their Vertical (and thereby inherit the Entity).
      importMasters: (payload) =>
        set((s) => {
          const next: any = {};
          if (payload.entities?.length) {
            const merged = mergeByName(s.entities || [], payload.entities);
            // An import must never leave the business without a default entity.
            if (merged.length && !merged.some((e) => e.is_default)) merged[0] = { ...merged[0], is_default: true };
            next.entities = merged;
          }
          if (payload.verticals?.length) next.verticals = mergeByName(s.verticals || [], payload.verticals);
          if (payload.products?.length) next.products = mergeByName(s.products, payload.products);
          if (payload.salespersons?.length) next.salespersons = mergeByName(s.salespersons as any, payload.salespersons as any);
          if (payload.paymentTerms?.length) next.paymentTerms = mergeByName(s.paymentTerms, payload.paymentTerms);
          if (payload.channels?.length) {
            const existing = new Set(s.channels.map((c) => c.organization.trim().toLowerCase()));
            next.channels = [...s.channels, ...payload.channels.filter((c) => !existing.has(c.organization.trim().toLowerCase()))];
          }
          Object.entries(payload.masters || {}).forEach(([table, items]) => {
            if (items?.length) next[table] = mergeByName((s as any)[table] || [], items);
          });
          return next;
        }),

      // Products
      addProduct: (p) => set((s) => ({ products: [...s.products, p] })),
      updateProduct: (id, p) => set((s) => ({ products: s.products.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
      removeProduct: (id) => set((s) => ({ products: s.products.filter((x) => x.id !== id) })),

      // Salespersons
      addSalesperson: (sp) => set((s) => ({ salespersons: [...s.salespersons, sp] })),
      updateSalesperson: (id, sp) => set((s) => ({ salespersons: s.salespersons.map((x) => (x.id === id ? { ...x, ...sp } : x)) })),
      removeSalesperson: (id) => set((s) => ({ salespersons: s.salespersons.filter((x) => x.id !== id) })),

      // Resolutions
      addResolution: (r) => set((s) => ({ resolutions: [...s.resolutions, r] })),
      /**
       * Editing a resolution carries the change through to every lead
       * wearing it.
       *
       * A lead stores the resolution's code as well as its id, because that
       * is what every list, export and report prints. Change the name here
       * and, without this, six screens keep showing the old wording against
       * leads that were never touched again — the record would say one thing
       * and the master another. So the rename lands everywhere at once.
       *
       * The Workflow screen needs no such help: it is derived from this list
       * on every render, so it is never out of date.
       */
      updateResolution: (id, r) => set((s) => {
        const before = s.resolutions.find((x) => x.id === id);
        const resolutions = s.resolutions.map((x) => (x.id === id ? { ...x, ...r } : x));
        const after = resolutions.find((x) => x.id === id);
        if (!before || !after || before.code === after.code) return { resolutions };
        return {
          resolutions,
          leads: s.leads.map((l) => (l.resolution_id === id || l.resolution_code === before.code
            ? { ...l, resolution_id: after.id, resolution_code: after.code }
            : l)),
        };
      }),

      resolutionUsage: (id) => {
        const s = get();
        const r = s.resolutions.find((x) => x.id === id);
        return s.leads.filter((l) => l.resolution_id === id || (r && l.resolution_code === r.code)).length;
      },
      removeResolution: (id) => set((s) => ({ resolutions: s.resolutions.filter((x) => x.id !== id) })),

      // Leads
      addLead: (l) => {
        set((s) => ({
          leads: [l, ...s.leads],
          activities: [
            ...s.activities,
            {
              id: uid(),
              lead_id: l.id,
              entity_type: 'lead',
              entity_id: l.id,
              activity_type: 'lead_created',
              description: `Lead created — ${l.organization}`,
              created_by: l.salesperson_id,
              created_at: new Date().toISOString(),
            },
          ],
        }));
      },
      /**
       * Any change to a lead may be the one that finishes it. Rather than
       * asking every screen that records a payment to remember to close the
       * deal, the store checks after each update: once the money is fully
       * in, the deal is done.
       */
      updateLead: (id, updates) => set((s) => ({
        leads: s.leads.map((l) => {
          if (l.id !== id) return l;
          const next = { ...l, ...updates, updated_at: new Date().toISOString() };
          if (!next.deal_completed && isFullyPaid(next)) {
            next.deal_completed = true;
            next.deal_completed_at = new Date().toISOString();
            next.resolution_code = next.resolution_code || 'Full Payment Received';
          }
          return next;
        }),
      })),

      /** Close a deal by hand — Full Payment Received, or Collection Closed. */
      completeDeal: (id, reason) => set((s) => ({
        leads: s.leads.map((l) => (l.id === id ? {
          ...l,
          deal_completed: true,
          deal_completed_at: new Date().toISOString(),
          resolution_code: reason,
          updated_at: new Date().toISOString(),
        } : l)),
      })),

      /** Put a finished deal back into the pipeline, if it was closed in error. */
      reopenDeal: (id) => set((s) => ({
        leads: s.leads.map((l) => (l.id === id ? {
          ...l, deal_completed: false, deal_completed_at: undefined, updated_at: new Date().toISOString(),
        } : l)),
      })),
      removeLead: (id) => set((s) => ({ leads: s.leads.filter((l) => l.id !== id) })),

      /**
       * The one way a lead's stage ever changes.
       *
       * Every screen routes through here, so the rules cannot differ between
       * the Kanban, the resolution popup and the lead workspace. When the
       * work for the next stage has not been done the resolution is still
       * recorded — the call happened, and the history should say so — but
       * the lead stays where it is, and the caller is told why.
       */
      moveLeadStage: (id, toStage, resolution) => {
        const state = get();
        const lead = state.leads.find((l) => l.id === id);
        if (!lead) return { ok: false, reason: 'That lead no longer exists.' };

        const fromStage = lead.stage;
        const stamp = new Date().toISOString();

        // Recording the outcome always happens, whether or not it moves.
        const recordResolution = (extra: Partial<Lead> = {}) => ({
          ...lead,
          resolution_code: resolution.code,
          resolution_id: resolution.id,
          last_contact_date: todayISO(),
          updated_at: stamp,
          ...extra,
        });

        const log = (description: string, metadata: Record<string, unknown>): Activity => ({
          id: uid(),
          lead_id: id,
          entity_type: 'lead',
          entity_id: id,
          activity_type: 'stage_changed',
          description,
          // Where the lead stood before this. Without it the Audit Log can
          // show what happened but cannot put it back.
          metadata: {
            ...metadata,
            fromStage,
            prevResolutionCode: lead.resolution_code || '',
            prevResolutionId: lead.resolution_id || '',
            prevCompleted: !!lead.deal_completed,
          },
          created_by: state.currentUser?.id || '',
          created_at: stamp,
        });

        // A resolution that closes the deal outright.
        if (CLOSING_RESOLUTIONS.includes(resolution.name)) {
          set({
            leads: state.leads.map((l) => (l.id === id
              ? recordResolution({ deal_completed: true, deal_completed_at: stamp })
              : l)),
            activities: [...state.activities, log(`Deal completed — ${resolution.name}`, { resolution: resolution.code, changed: true })],
          });
          return { ok: true };
        }

        // Some outcomes are worth recording but do not carry the deal on.
        if (!resolutionAdvances(fromStage, resolution.name)) {
          set({
            leads: state.leads.map((l) => (l.id === id ? recordResolution() : l)),
            activities: [...state.activities, log(`Resolution: ${resolution.code} — stage unchanged`, { resolution: resolution.code })],
          });
          return { ok: false, reason: whyNotAdvancing(fromStage, resolution.name) || undefined };
        }

        // The gate: has the work for the next stage actually been done?
        const verdict = canAdvance(lead, toStage);
        if (!verdict.ok) {
          set({
            leads: state.leads.map((l) => (l.id === id ? recordResolution() : l)),
            activities: [...state.activities, log(`Resolution: ${resolution.code} — held at ${fromStage}`, { resolution: resolution.code, blocked: verdict.reason })],
          });
          return verdict;
        }

        set({
          leads: state.leads.map((l) => (l.id === id ? recordResolution({ stage: toStage }) : l)),
          activities: [...state.activities, log(
            `Stage: ${fromStage} → ${toStage} | Resolution: ${resolution.code}`,
            { from: fromStage, to: toStage, resolution: resolution.code, changed: true },
          )],
        });
        return { ok: true };
      },

      // Meetings
      addMeeting: (m) => set((s) => ({ meetings: [m, ...s.meetings] })),
      updateMeeting: (id, m) => set((s) => ({ meetings: s.meetings.map((x) => (x.id === id ? { ...x, ...m, updated_at: new Date().toISOString() } : x)) })),

      // Channels
      addChannel: (c) => set((s) => ({ channels: [c, ...s.channels] })),
      updateChannel: (id, c) => set((s) => ({ channels: s.channels.map((x) => (x.id === id ? { ...x, ...c } : x)) })),

      // Enquiries
      addEnquiry: (e) => set((s) => ({ enquiries: [e, ...s.enquiries] })),
      updateEnquiry: (id, e) => set((s) => ({ enquiries: s.enquiries.map((x) => (x.id === id ? { ...x, ...e } : x)) })),

      // Target plans
      addTarget: (t) => set((s) => ({ targets: [...s.targets, t] })),
      updateTarget: (id, t) => set((s) => ({
        targets: s.targets.map((x) => (x.id === id ? { ...x, ...t, updated_at: new Date().toISOString() } : x)),
      })),
      removeTarget: (id) => set((s) => ({ targets: s.targets.filter((x) => x.id !== id) })),

      // Exactly one plan may exist per Entity + Vertical + Period, so saving
      // the same combination updates it rather than creating a duplicate.
      // Editing a plan changes every future recurrence of it by definition,
      // because the recurrence is derived from the plan rather than stored.
      saveTargetPlan: (plan) => {
        // One target per Entity + Vertical. The period on it is only the unit
        // it was entered in, so re-saving in a different unit replaces the
        // number rather than creating a second target alongside it.
        const existing = get().targets.find((p) =>
          p.entity_id === plan.entity_id &&
          p.vertical_id === plan.vertical_id);
        const stamp = new Date().toISOString();
        if (existing) {
          const merged = { ...existing, ...plan, id: existing.id, created_at: existing.created_at, updated_at: stamp };
          set((s) => ({ targets: s.targets.map((p) => (p.id === existing.id ? merged : p)) }));
          return merged;
        }
        const created = { ...plan, id: plan.id || uid(), created_at: stamp, updated_at: stamp };
        set((s) => ({ targets: [...s.targets, created] }));
        return created;
      },

      // ─── Activity (meeting) plans ───────────────────────────
      // Same one-per-Entity+Vertical+Period rule as sales targets.
      saveActivityPlan: (plan) => {
        const rows = get().activityTargets || [];
        // Same rule as sales targets: one per Entity + Vertical, with the
        // period recording only the unit it was entered in.
        const existing = rows.find((p) =>
          p.entity_id === plan.entity_id &&
          p.vertical_id === plan.vertical_id);
        const stamp = new Date().toISOString();
        if (existing) {
          const merged = { ...existing, ...plan, id: existing.id, created_at: existing.created_at, updated_at: stamp };
          set((s) => ({ activityTargets: (s.activityTargets || []).map((p) => (p.id === existing.id ? merged : p)) }));
          return merged;
        }
        const created = { ...plan, id: plan.id || uid(), created_at: stamp, updated_at: stamp };
        set((s) => ({ activityTargets: [...(s.activityTargets || []), created] }));
        return created;
      },
      removeActivityPlan: (id) =>
        set((s) => ({ activityTargets: (s.activityTargets || []).filter((p) => p.id !== id) })),

      // Activities
      addActivity: (a) => set((s) => ({ activities: [...s.activities, a] })),

      /**
       * Whether an entry in the trail has an honest opposite.
       *
       * Most of the log is a record of things that happened in the world — a
       * call was made, an email went out — and those cannot be un-happened.
       * Two kinds can be put back, because the application made the change
       * itself and knows exactly what it changed: a stage that was moved,
       * and a payment that was recorded. Everything else is history, and the
       * Audit Log says so rather than offering a button that does nothing.
       */
      canUndoActivity: (a) => {
        if (!a || a.undone_at) return false;
        const m = (a.metadata || {}) as Record<string, unknown>;
        if (a.activity_type === 'stage_changed') {
          // Only where the lead actually moved. A resolution that was
          // recorded and deliberately held the stage has nothing to put back.
          return !!m.changed && typeof m.fromStage === 'string' && !!m.fromStage;
        }
        if (a.activity_type === 'payment_received') return typeof m.paymentId === 'string' && !!m.paymentId;
        return false;
      },

      undoActivity: (activityId) => {
        const s = get();
        // The trail is kept in two places: the store's own list, and the
        // copy embedded on the lead. Either may hold the entry.
        const a = s.activities.find((x) => x.id === activityId)
          || s.leads.flatMap((l) => l.activities || []).find((x) => x.id === activityId);
        if (!a) return { ok: false, reason: 'That entry is no longer in the log.' };
        if (a.undone_at) return { ok: false, reason: 'That entry has already been undone.' };
        const m = (a.metadata || {}) as Record<string, unknown>;
        const lead = s.leads.find((l) => l.id === (a.lead_id || a.entity_id));
        if (!lead) return { ok: false, reason: 'The lead this belonged to no longer exists.' };

        const stamp = new Date().toISOString();
        const markUndone = (list: Activity[]) =>
          list.map((x) => (x.id === activityId ? { ...x, undone_at: stamp } : x));
        /* The same entry may be on the lead as well, and both copies have to
           agree or the button comes back on the next render. */
        const markOnLead = (l: Lead) => (l.activities?.some((x) => x.id === activityId)
          ? { ...l, activities: markUndone(l.activities as Activity[]) }
          : l);

        const trail = (description: string): Activity => ({
          id: uid(),
          lead_id: lead.id,
          entity_type: 'lead',
          entity_id: lead.id,
          activity_type: 'stage_changed',
          description,
          metadata: { undoOf: activityId },
          created_by: s.currentUser?.id || '',
          // The trail prints a name; without this it prints a raw id.
          created_by_name: s.currentUser?.full_name || 'System',
          created_at: stamp,
        });

        if (a.activity_type === 'stage_changed' && typeof m.fromStage === 'string') {
          const back = m.fromStage as Lead['stage'];
          set({
            leads: s.leads.map((l) => (l.id === lead.id ? markOnLead({
              ...l,
              stage: back,
              resolution_code: (m.prevResolutionCode as string) || '',
              resolution_id: (m.prevResolutionId as string) || '',
              deal_completed: !!m.prevCompleted,
              deal_completed_at: m.prevCompleted ? l.deal_completed_at : undefined,
              updated_at: stamp,
            }) : markOnLead(l))),
            activities: [...markUndone(s.activities), trail(`Undone — returned to ${back}`)],
          });
          return { ok: true };
        }

        if (a.activity_type === 'payment_received' && typeof m.paymentId === 'string') {
          const pid = m.paymentId as string;
          const gone = (lead.payments || []).find((pp: { id: string }) => pp.id === pid);
          if (!gone) return { ok: false, reason: 'That payment has already been removed.' };
          set({
            leads: s.leads.map((l) => (l.id === lead.id ? markOnLead({
              ...l,
              payments: (l.payments || []).filter((pp: { id: string }) => pp.id !== pid),
              // A deal that only completed because of this payment is open again.
              deal_completed: m.completedByThis ? false : l.deal_completed,
              deal_completed_at: m.completedByThis ? undefined : l.deal_completed_at,
              updated_at: stamp,
            }) : markOnLead(l))),
            activities: [...markUndone(s.activities), trail('Undone — payment removed')],
          });
          return { ok: true };
        }

        return { ok: false, reason: 'This entry is a record of something that happened, so there is nothing to put back.' };
      },

      // Notifications
      addNotification: (n) => set((s) => ({ notifications: [n, ...s.notifications] })),
      markNotificationRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n)) })),
      markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, is_read: true })) })),

      // Audit
      addAuditLog: (log) => set((s) => ({ auditLogs: [log, ...s.auditLogs] })),

      // Heat Map
      updateHeatmapCell: (customerName, productId, value) =>
        set((s) => {
          const existing = s.heatmapCells.find((c) => c.customer_name === customerName && c.product_id === productId);
          if (existing) {
            return { heatmapCells: s.heatmapCells.map((c) => (c.id === existing.id ? { ...c, value, updated_at: new Date().toISOString() } : c)) };
          }
          return { heatmapCells: [...s.heatmapCells, { id: uid(), customer_name: customerName, product_id: productId, value, updated_at: new Date().toISOString() }] };
        }),

      // ─── Notes ──────────────────────────────────────────────
      notes: [] as import('@/types').Note[],
      addNote: (n: import('@/types').Note) => set((s) => ({ notes: [n, ...s.notes] })),
      updateNote: (id: string, updates: Partial<import('@/types').Note>) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...updates } : n)) })),
      deleteNote: (id: string) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
      togglePinNote: (id: string) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, is_pinned: !n.is_pinned } : n)) })),

      // ─── Call Log ───────────────────────────────────────────
      callLogs: [] as import('@/types').CallLog[],
      addCallLog: (c: import('@/types').CallLog) => {
        set((s) => ({
          callLogs: [c, ...s.callLogs],
          activities: [...s.activities, {
            id: uid(), lead_id: c.lead_id, entity_type: 'lead' as const, entity_id: c.lead_id,
            activity_type: 'call_made' as const, description: `${c.direction === 'incoming' ? '📞 Incoming' : c.direction === 'outgoing' ? '📞 Outgoing' : '📞 Missed'} call — ${c.contact_name}${c.outcome ? ': ' + c.outcome : ''}`,
            created_by: c.created_by, created_at: c.created_at,
          }],
        }));
      },

      // ─── Payment Terms ──────────────────────────────────────
      addPaymentTerm: (pt: PaymentTerm) => set((s) => ({ paymentTerms: [...s.paymentTerms, pt] })),
      updatePaymentTerm: (id: string, pt: Partial<PaymentTerm>) => set((s) => ({ paymentTerms: s.paymentTerms.map((p) => (p.id === id ? { ...p, ...pt } : p)) })),
      removePaymentTerm: (id: string) => set((s) => ({ paymentTerms: s.paymentTerms.filter((p) => p.id !== id) })),

      // ─── Auto Numbering ─────────────────────────────────────
      autoNumbers: {
        lead: { prefix: 'BSS/L/', current: 8, pad_length: 4 },
        quotation: { prefix: 'BSS/Q/', current: 1, pad_length: 4 },
        po: { prefix: 'BSS/PO/', current: 2, pad_length: 4 },
        so: { prefix: 'BSS/SO/', current: 2, pad_length: 4 },
        invoice: { prefix: 'BSS/INV/', current: 12, pad_length: 4 },
        receipt: { prefix: 'BSS/REC/', current: 3, pad_length: 4 },
      } as Record<string, import('@/types').AutoNumberConfig>,
      getNextNumber: (type: string): string => {
        const state = get();
        const config = state.autoNumbers[type];
        if (!config) return uid().slice(0, 8);
        const num = config.current + 1;
        const padded = String(num).padStart(config.pad_length, '0');
        set({ autoNumbers: { ...state.autoNumbers, [type]: { ...config, current: num } } });
        return `${config.prefix}${padded}`;
      },

      // ─── Favorites ──────────────────────────────────────────
      favorites: [] as import('@/types').Favorite[],
      toggleFavorite: (entityType: string, entityId: string, label: string) =>
        set((s) => {
          const exists = s.favorites.find((f) => f.entity_type === entityType && f.entity_id === entityId);
          if (exists) return { favorites: s.favorites.filter((f) => f.id !== exists.id) };
          return { favorites: [...s.favorites, { id: uid(), entity_type: entityType, entity_id: entityId, label, created_at: new Date().toISOString() }] };
        }),
      isFavorite: (entityType: string, entityId: string): boolean => {
        return get().favorites.some((f) => f.entity_type === entityType && f.entity_id === entityId);
      },

      // ─── Correspondence ─────────────────────────────────────
      correspondence: [] as Array<{ id: string; lead_id: string; type: string; subject: string; recipient: string; cc?: string; bcc?: string; body: string; attachments: string[]; sent_by: string; sent_date: string; status: string; template_name?: string }>,
      addCorrespondence: (c: any) => set((s) => ({ correspondence: [c, ...(s.correspondence || [])] })),

      // ─── Attachments ────────────────────────────────────────
      attachments: [] as Attachment[],
      addAttachment: (a: Attachment) => set((s) => ({ attachments: [a, ...(s.attachments || [])] })),
      removeAttachment: (id: string) => set((s) => ({ attachments: (s.attachments || []).filter((x) => x.id !== id) })),

      // ─── Company Documents ──────────────────────────────────
      // Uploaded by the business; nothing is pre-loaded.
      documentSlots: DEFAULT_DOCUMENT_SLOTS.map((d) => ({ ...d, created_at: new Date().toISOString() })),

      addDocumentSlot: (label, usage) => {
        const key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || uid();
        const slot: DocumentSlot = {
          id: uid(),
          key,
          label,
          usage: usage || `Sent with the ${label} email.`,
          in_correspondence: true,
          created_at: new Date().toISOString(),
        };
        const mail = defaultDocumentEmail(label);
        set((s) => ({
          documentSlots: [...(s.documentSlots || []), slot],
          // A kind of document is only useful if something can send it, so the
          // template is made at the same moment rather than left as a second
          // job the user has to remember.
          emailTemplates: [...s.emailTemplates, {
            id: uid(),
            name: label,
            category: key,
            subject: mail.subject,
            body: mail.body,
            variables: ['{{CustomerName}}', '{{Company}}', '{{Salesperson}}', '{{DocumentLink}}'],
            is_active: true,
            created_by: '',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }],
        }));
        return slot;
      },

      updateDocumentSlot: (id, patch) => set((s) => {
        const before = (s.documentSlots || []).find((d) => d.id === id);
        const documentSlots = (s.documentSlots || []).map((d) => (d.id === id ? { ...d, ...patch } : d));
        if (!before || !patch.label || patch.label === before.label) return { documentSlots };
        // The template carries the same name, so renaming here renames there.
        return {
          documentSlots,
          emailTemplates: s.emailTemplates.map((t: any) => (t.category === before.key ? { ...t, name: patch.label } : t)),
        };
      }),

      removeDocumentSlot: (id) => set((s) => {
        const slot = (s.documentSlots || []).find((d) => d.id === id);
        if (!slot) return {};
        return {
          documentSlots: (s.documentSlots || []).filter((d) => d.id !== id),
          companyDocuments: (s.companyDocuments || []).filter((d: any) => (d.category || d.name) !== slot.key && (d.category || d.name) !== slot.label),
          emailTemplates: s.emailTemplates.filter((t: any) => t.category !== slot.key),
        };
      }),

      companyDocuments: [] as Array<{ id: string; name: string; category: string; description?: string; created_at: string }>,
      addCompanyDocument: (d: any) => set((s) => ({ companyDocuments: [...(s.companyDocuments || []), d] })),
      updateCompanyDocument: (id: string, patch: any) => set((s) => ({ companyDocuments: (s.companyDocuments || []).map((d: any) => d.id === id ? { ...d, ...patch } : d) })),
      removeCompanyDocument: (id: string) => set((s) => ({ companyDocuments: (s.companyDocuments || []).filter((d) => d.id !== id) })),

      // ─── Archive / Soft Delete ──────────────────────────────
      archivedLeads: [] as Lead[],
      archiveLead: (id: string) => set((s) => {
        const lead = s.leads.find((l) => l.id === id);
        if (!lead) return s;
        return { leads: s.leads.filter((l) => l.id !== id), archivedLeads: [...(s.archivedLeads || []), lead] };
      }),
      restoreLead: (id: string) => set((s) => {
        const lead = (s.archivedLeads || []).find((l) => l.id === id);
        if (!lead) return s;
        return { archivedLeads: (s.archivedLeads || []).filter((l) => l.id !== id), leads: [lead, ...s.leads] };
      }),

      // ─── Comments ───────────────────────────────────────────
      comments: [] as Array<{ id: string; lead_id: string; text: string; author: string; created_at: string }>,
      addComment: (leadId: string, text: string) => set((s) => ({
        comments: [{ id: uid(), lead_id: leadId, text, author: 'Admin User', created_at: new Date().toISOString() }, ...(s.comments || [])],
      })),
      deleteComment: (id: string) => set((s) => ({ comments: (s.comments || []).filter((c) => c.id !== id) })),

      // ─── Bulk Actions ───────────────────────────────────────
      bulkUpdateStage: (ids: string[], stage: CRMStage) => set((s) => ({
        leads: s.leads.map((l) => ids.includes(l.id) ? { ...l, stage, updated_at: new Date().toISOString() } : l),
      })),
      bulkAssign: (ids: string[], salespersonId: string) => set((s) => ({
        leads: s.leads.map((l) => ids.includes(l.id) ? { ...l, salesperson_id: salespersonId, updated_at: new Date().toISOString() } : l),
      })),

      // ─── Merge Leads ────────────────────────────────────────
      mergeLeads: (keepId: string, mergeId: string) => set((s) => {
        const keep = s.leads.find((l) => l.id === keepId);
        const merge = s.leads.find((l) => l.id === mergeId);
        if (!keep || !merge) return s;
        const merged = {
          ...keep,
          contacts: [...(keep.contacts || []), ...(merge.contacts || [])],
          quotations: [...(keep.quotations || []), ...(merge.quotations || [])],
          payments: [...(keep.payments || []), ...(merge.payments || [])],
          meetings: [...(keep.meetings || []), ...(merge.meetings || [])],
          activities: [...(keep.activities || []), ...(merge.activities || [])],
          notes: keep.notes ? (keep.notes + '\n---\n' + (merge.notes || '')) : merge.notes,
          updated_at: new Date().toISOString(),
        };
        return { leads: s.leads.map((l) => l.id === keepId ? merged : l).filter((l) => l.id !== mergeId) };
      }),

      // ─── Import History ─────────────────────────────────────
      importHistory: [] as Array<{ id: string; entity: string; count: number; date: string; status: string }>,
      addImportRecord: (record: any) => set((s) => ({ importHistory: [record, ...(s.importHistory || [])] })),

      // Email Templates
      addEmailTemplate: (t: any) => set((s) => ({ emailTemplates: [...s.emailTemplates, t] })),
      updateEmailTemplate: (id: string, t: any) => set((s) => ({ emailTemplates: s.emailTemplates.map((x) => (x.id === id ? { ...x, ...t } : x)) })),
      removeEmailTemplate: (id: string) => set((s) => ({ emailTemplates: s.emailTemplates.filter((x) => x.id !== id) })),

      // Reset
      resetToSeed: () => set(initialState()),
    }),
    {
      // Renamed from 'bss-v5-demo-data' — there is no demo data any more.
      name: 'bss-v5-data',
      version: 8,
      // Each step repairs one thing and passes the store on, oldest first.
      migrate: (persisted: any, version: number) => {
        let p = migrateToHierarchy(persisted, version);
        p = migrateTargetPlans(p, version);
        p = migrateSegments(p, version);
        p = migrateChannelPartnerNames(p, version);
        p = migratePhantomSalespersons(p, version);
        p = migrateDefaultPaymentTerms(p, version);
        p = migrateDocumentSlots(p, version);
        return p;
      },
    }
  )
);
