// ═══════════════════════════════════════════════════════════════
// BSS Sales Cultivator — Core Database Types
// Single source of truth for every entity in the system
// ═══════════════════════════════════════════════════════════════

// ─── Auth & Roles ────────────────────────────────────────────
export type UserRole = 'admin' | 'director' | 'sales_manager' | 'sales_executive' | 'finance' | 'operations' | 'viewer';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone?: string;
  avatar_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Session {
  user: User;
  access_token: string;
}

// ─── Company & Configuration ─────────────────────────────────
export interface CompanySettings {
  id: string;
  company_name: string;
  address?: string;
  country?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstin?: string;
  pan?: string;
  phone?: string;
  email?: string;
  website?: string;
  logo_url?: string;
  financial_year_start: string; // MM-DD format
  is_configured: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmailSettings {
  id: string;
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_password: string;
  from_email: string;
  from_name: string;
  default_cc?: string;
  default_bcc?: string;
  email_signature?: string;
  is_configured: boolean;
  created_at: string;
  updated_at: string;
}

// ─── Master Data ─────────────────────────────────────────────
export interface MasterItem {
  id: string;
  name: string;
  code?: string;
  description?: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// ═══════════════════════════════════════════════════════════════
// BUSINESS HIERARCHY — Entity → Vertical → Product
// This is the single backbone of the entire application. Every
// module (Admin, Setup, Targets, Reports, Dashboards, Filters)
// must resolve data through this chain and never invert it.
// ═══════════════════════════════════════════════════════════════

/** Level 1 — a business entity: one of the legal companies the business trades as */
export interface Entity extends MasterItem {
  /**
   * The entity the application assumes unless told otherwise. Exactly one
   * entity carries this at a time; setting it on another clears it here.
   */
  is_default?: boolean;
}

/** Level 2 — a vertical always belongs to exactly one Entity */
export interface Vertical extends MasterItem {
  entity_id: string;
}

/** Level 3 — a product always belongs to exactly one Vertical.
 *  The Entity is never stored on the product: it is inherited through the Vertical. */
export interface Product extends MasterItem {
  vertical_id: string;
  price: number;
  dealer_discount_percent?: number;
  discount_percent?: number;
  hsn_code?: string;
  gst_rate?: number;
  unit?: string;
  image_url?: string;
}

export interface Salesperson {
  id: string;
  user_id?: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  region_id?: string;
  region?: MasterItem;
  is_active: boolean;
  target_monthly?: number;
  target_quarterly?: number;
  created_at: string;
}

// ─── CRM Stages & Resolutions ────────────────────────────────
export type CRMStage = 'Lead' | 'Prospect' | 'Approach' | 'Negotiation' | 'Order' | 'Collection';

export const CRM_STAGES: CRMStage[] = ['Lead', 'Prospect', 'Approach', 'Negotiation', 'Order', 'Collection'];

export const STAGE_COLORS: Record<CRMStage, string> = {
  Lead: '#6b7280',
  Prospect: '#8b5cf6',
  Approach: '#3b82f6',
  Negotiation: '#f59e0b',
  Order: '#16a34a',
  Collection: '#06b6d4',
};

export interface Resolution {
  id: string;
  stage: CRMStage;
  name: string;
  code: string; // e.g. "Ringing - L"
  advances_stage: boolean; // whether selecting this moves card to next stage
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

// ─── CRM Lead / Opportunity ──────────────────────────────────
export interface LeadContact {
  id: string;
  name: string;
  designation?: string;
  department?: string;
  phone?: string;
  email?: string;
  is_primary: boolean;
}

export interface Lead {
  id: string;
  organization: string;
  address?: string;
  /** Structured location, captured on the lead form. */
  country?: string;
  state?: string;
  city?: string;
  /** Set when the lead came through a channel partner. */
  channel_partner_id?: string;
  department?: string;
  contact_name: string;
  contact_phone?: string;
  contact_email?: string;
  contacts?: LeadContact[]; // multi-contact support
  referred_by?: string;
  salesperson_id: string;
  salesperson?: Salesperson;
  product_ids: string[];
  products?: Product[];
  source_id?: string;
  source?: MasterItem;
  industry_id?: string;
  industry?: MasterItem;
  region_id?: string;
  region?: MasterItem;
  priority_id?: string;
  priority?: MasterItem;
  customer_type_id?: string;
  /** Whether this deal is with a new or an existing customer. */
  customer_type?: 'New' | 'Existing';
  stage: CRMStage;
  resolution_id?: string;
  resolution?: Resolution;
  resolution_code?: string;
  /**
   * A finished deal. Set when the full payment lands, or when Full Payment
   * Received / Collection Closed is chosen. A completed deal leaves the
   * working pipeline entirely — it appears under Done Deals and against its
   * customer, and nowhere else.
   */
  deal_completed?: boolean;
  deal_completed_at?: string;
  /** Qualification — multiple choice; '' means not yet answered.
   *  Asked from Prospect onwards, never at Lead stage. */
  bant_budget: string;
  bant_authority: string;
  bant_need: string;
  bant_timeline: string;
  // Dates
  follow_up_date?: string;
  /** A note written against the next follow-up, shown on the calendar. */
  follow_up_note?: string;
  last_contact_date?: string;
  created_at: string;
  updated_at: string;
  // When this lead falls due again.  is retained only so that
  // data written before follow-ups became date-only still loads; nothing
  // writes or reads it now.
  next_action?: string;
  next_action_date?: string;
  deal_name?: string; // name each dealing/interaction
  // Notes
  notes?: string;
  // Related
  quotations?: Quotation[];
  meetings?: Meeting[];
  activities?: Activity[];
  attachments?: Attachment[];
  purchase_order?: PurchaseOrder;
  sales_order?: SalesOrder;
  payments?: Payment[];
}

// ─── Meetings ────────────────────────────────────────────────
export type MeetingType = 'New Prospect' | 'Existing Customer' | 'Channel Partner';
// 'Not Attended' and 'Rescheduled' are what the meeting outcome flows actually
// write; 'No Show' and 'Cancelled' remain for records created before them.
export type MeetingStatus = 'Scheduled' | 'Completed' | 'Cancelled' | 'No Show' | 'Not Attended' | 'Rescheduled';

export interface Meeting {
  id: string;
  lead_id?: string;
  lead?: Lead;
  date: string;
  time: string;
  customer_name: string;
  contact_person: string;
  salesperson_id: string;
  salesperson?: Salesperson;
  meeting_type: MeetingType;
  purpose?: string;
  outcome?: string;
  notes?: string;
  next_action?: string;
  status: MeetingStatus;
  location?: string;
  created_at: string;
  updated_at: string;
}

// ─── Quotations ──────────────────────────────────────────────
export type QuotationStatus = 'Draft' | 'Sent' | 'Pending' | 'Revised' | 'Accepted' | 'Rejected' | 'Expired';

export interface QuotationLineItem {
  id: string;
  product_id: string;
  product?: Product;
  /** Name as quoted — kept on the line so renaming a product never rewrites history. */
  product_name: string;
  qty: number;
  unit_price: number;
  total: number;
  // Carried only by lines captured through the full quotation form; the quote
  // builder in the lead workspace works from qty × unit_price alone.
  quotation_id?: string;
  quantity?: number;
  discount_percent?: number;
  gst_rate?: number;
}

export interface Quotation {
  id: string;
  quotation_number: string;
  lead_id: string;
  lead?: Lead;
  date: string;
  valid_until?: string;
  salesperson_id: string;
  salesperson?: Salesperson;
  line_items: QuotationLineItem[];
  subtotal: number;
  discount_amount: number;
  gst_amount: number;
  total: number;
  margin_percent?: number;
  revision: number;
  status: QuotationStatus;
  notes?: string;
  terms?: string;
  created_at: string;
  updated_at: string;
}

// ─── Purchase Orders ─────────────────────────────────────────
export type POStatus = 'Received' | 'Active' | 'Completed' | 'Cancelled';

export interface PurchaseOrder {
  id: string;
  po_number: string;
  lead_id: string;
  lead?: Lead;
  quotation_id?: string;
  quotation?: Quotation;
  date: string;
  value: number;
  status: POStatus;
  delivery_date?: string;
  payment_terms?: string;
  notes?: string;
  attachment_url?: string;
  created_at: string;
  updated_at: string;
}

// ─── Sales Orders ────────────────────────────────────────────
export type SOStatus = 'Issued' | 'Production' | 'Dispatch Ready' | 'Dispatched' | 'Delivered' | 'Installed' | 'Completed' | 'Cancelled';

export interface SalesOrder {
  id: string;
  /** Generated by the application and never typed by hand or overwritten. */
  so_number: string;
  /**
   * The customer's own reference for this order, when they have one. Kept
   * separately so it can never displace the system-generated number.
   */
  customer_so_ref?: string;
  lead_id: string;
  lead?: Lead;
  po_id: string;
  purchase_order?: PurchaseOrder;
  date: string;
  value: number;
  status: SOStatus;
  delivery_date?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ─── Payments & Collection ───────────────────────────────────
export type PaymentType = 'Advance' | 'Partial Payment' | 'Full Payment';
export type PaymentMode = 'NEFT' | 'RTGS' | 'Cheque' | 'Cash' | 'UPI' | 'DD' | 'Credit Card' | 'Debit Card';

export interface Payment {
  id: string;
  lead_id: string;
  lead?: Lead;
  date: string;
  amount: number;
  payment_type: PaymentType;
  payment_mode: PaymentMode;
  reference_number?: string;
  invoice_number?: string;
  bank_name?: string;
  remarks?: string;
  receipt_url?: string;
  created_at: string;
}

// ─── Outstanding ─────────────────────────────────────────────
export interface OutstandingRecord {
  id: string;
  lead_id: string;
  customer_name: string;
  salesperson_id: string;
  salesperson?: Salesperson;
  po_value: number;
  paid: number;
  balance: number;
  po_date: string;
  age_days: number;
  ageing_bucket: '0-30' | '31-60' | '61-90' | '90+';
  promise_to_pay_date?: string;
  reminder_status?: string;
  last_reminder_date?: string;
}

// ─── Channel Partners ────────────────────────────────────────
export type ChannelStatus = 'To Contact' | 'In Discussion' | 'Proposal Sent' | 'Contract Signed' | 'Active' | 'Inactive' | 'Lost';

export interface ChannelPartner {
  id: string;
  organization: string;
  contact_person: string;
  phone?: string;
  email?: string;
  product_ids: string[];
  products?: Product[];
  source_id?: string;
  source?: MasterItem;
  status: ChannelStatus;
  salesperson_id: string;
  salesperson?: Salesperson;
  target_enquiries: number;
  target_sales: number;
  deposit: number;
  commission_percent?: number;
  agreement_date?: string;
  agreement_expiry?: string;
  notes?: string;
  last_contact_date?: string;
  created_at: string;
  updated_at: string;
}

// ─── Enquiry Funnel ──────────────────────────────────────────
export type EnquiryStatus = 'New' | 'Tentative - Cold' | 'Tentative - Warm' | 'Tentative - Hot' | 'Quote Sent' | 'PO Received' | 'Partial Paid' | 'Full Paid' | 'Lost';

export interface Enquiry {
  id: string;
  date: string;
  organization: string;
  contact_person: string;
  phone?: string;
  salesperson_id: string;
  salesperson?: Salesperson;
  product_id?: string;
  product?: Product;
  source_id?: string;
  source?: MasterItem;
  status: EnquiryStatus;
  quote_value?: number;
  loss_reason?: string;
  notes?: string;
  channel_partner_id?: string;
  channel_partner?: ChannelPartner;
  created_at: string;
  updated_at: string;
}

// ─── Heat Map ────────────────────────────────────────────────
export type HeatMapValue = 'Purchased' | 'Interested' | 'Opportunity' | 'Competitor' | 'N/A';

export const HEATMAP_COLORS: Record<HeatMapValue, string> = {
  Purchased: '#16a34a',
  Interested: '#2563eb',
  Opportunity: '#d97706',
  Competitor: '#DC2626',
  'N/A': '#8b8b8b',
};

export interface HeatMapCell {
  id: string;
  customer_name: string;
  product_id: string;
  value: HeatMapValue;
  updated_at: string;
}

// ─── Targets ─────────────────────────────────────────────────
export type TargetPeriod = 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly';

/** The four independent business functions a vertical is planned against. */
export type TargetFunction = 'quotes' | 'purchase_orders' | 'sales' | 'collection';

export const TARGET_FUNCTIONS: TargetFunction[] = ['quotes', 'purchase_orders', 'sales', 'collection'];

/**
 * A TargetPlan is the unit of planning: one Entity → one Vertical → one Period.
 *
 * It stores ONLY promised values. Actuals are never stored and never entered by
 * a user — they are computed live from the Quotation, Purchase Order, Sales
 * Order and Collection modules.
 *
 * A plan recurs: one row describes every future period, with Monthly/Quarterly/
 * Yearly plans compounding by grow_pct each cycle.
 */
export interface TargetPlan {
  id: string;
  entity_id: string;
  vertical_id: string;
  /** The unit the numbers below were typed in — never a separate target. */
  period: TargetPeriod;
  /** The user picks only this; end_date is always derived. */
  start_date: string;
  end_date: string;
  /** Compounding growth per cycle. Not applicable to Weekly. */
  grow_pct: number;

  // Every target is planned separately for new and for existing customers.

  // ── Tab 1 — Quotes ──
  new_avg_quote_value: number;
  new_quote_count: number;
  exist_avg_quote_value: number;
  exist_quote_count: number;

  // ── Tab 2 — Purchase Orders ──
  new_avg_po_value: number;
  new_po_count: number;
  exist_avg_po_value: number;
  exist_po_count: number;

  // ── Tab 3 — Sales ──
  new_sales_value: number;
  new_sales_qty: number;
  exist_sales_value: number;
  exist_sales_qty: number;

  // ── Tab 4 — Collection ──
  new_collection_value: number;
  exist_collection_value: number;

  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** @deprecated Superseded by TargetPlan. Kept only so the v2 → v3 migration
 *  can read old rows; no runtime code should reference this. */
export type Target = TargetPlan;

// ─── Activity (Meeting) Targets ──────────────────────────────

/** The two independent activity pipelines. They are never merged. */
export type ActivityStream = 'customer' | 'channel';

/** Customer activities are planned separately for new and existing customers. */
export type CustomerSegment = 'new' | 'existing';

/**
 * An ActivityTargetPlan covers one Entity → Vertical → Period, like a
 * TargetPlan, but plans *activity* rather than money.
 *
 * It carries TWO completely independent growth percentages:
 *   customer_grow_pct → applies only to the six customer activity targets
 *   channel_grow_pct  → applies only to the three channel partner targets
 * Changing one never affects the other.
 *
 * Only targets are stored. Actuals are always computed from logged meetings,
 * calls, emails and channel partner records.
 */
export interface ActivityTargetPlan {
  id: string;
  entity_id: string;
  vertical_id: string;
  period: TargetPeriod;
  start_date: string;
  end_date: string;

  // ── Tab 1 — Customer Activities ──
  /** Growth for customer activities only. Never touches channel targets. */
  customer_grow_pct: number;
  // Section 1 — New customers
  new_meetings: number;
  new_calls: number;
  new_emails: number;
  // Section 2 — Existing customers
  existing_meetings: number;
  existing_calls: number;
  existing_emails: number;

  // ── Channel Partners — its own module in Set Targets ──
  //
  // These grow by a fixed NUMBER each period rather than a percentage:
  // 2 partners with a grow number of 1 means 2 this month, 3 next, 4 after.
  /** How many channel partners must be signed in the period. */
  channel_new_partners: number;
  /** Added to the partner target each period. */
  channel_partner_grow: number;
  /** How many channel partner meetings must happen in the period. */
  channel_meetings: number;
  /** Added to the meetings target each period. */
  channel_meeting_grow: number;

  /** @deprecated Channel targets now grow by a number, not a percentage. */
  channel_grow_pct?: number;
  /** @deprecated Active partners are a standing count, not a target. */
  channel_active_partners?: number;

  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ─── Activities / Timeline ───────────────────────────────────
export type ActivityType =
  | 'lead_created'
  | 'stage_changed'
  | 'resolution_set'
  | 'meeting_scheduled'
  | 'meeting_completed'
  | 'meeting_cancelled'
  // Written by the meeting outcome flows in the lead workspace and the
  // follow-up reminder; kept alongside the two above, which older records use.
  | 'meeting_done'
  | 'meeting_missed'
  | 'call_made'
  | 'email_sent'
  | 'brochure_sent'
  | 'company_profile_sent'
  | 'proposal_sent'
  | 'quote_sent'
  | 'quote_revised'
  | 'quote_accepted'
  | 'quote_rejected'
  | 'demo_scheduled'
  | 'demo_completed'
  | 'po_received'
  | 'so_issued'
  | 'payment_received'
  | 'followup_done'
  | 'followup_rescheduled'
  | 'followup_skipped'
  | 'note_added'
  | 'attachment_added'
  | 'field_updated'
  | 'bant_updated';

export interface Activity {
  id: string;
  lead_id?: string;
  entity_type: 'lead' | 'meeting' | 'quotation' | 'payment' | 'channel_partner' | 'enquiry';
  entity_id: string;
  activity_type: ActivityType;
  description: string;
  metadata?: Record<string, unknown>;
  created_by: string;
  created_by_name?: string;
  created_at: string;
  /** Set when this entry has been put back from the Audit Log. */
  undone_at?: string;
}

// ─── Audit Log ───────────────────────────────────────────────
export interface AuditLog {
  id: string;
  entity_type: string;
  entity_id: string;
  action: 'create' | 'update' | 'delete';
  changes?: Record<string, { old: unknown; new: unknown }>;
  user_id: string;
  user_name: string;
  ip_address?: string;
  created_at: string;
}

// ─── Notifications ───────────────────────────────────────────
export type NotificationType = 'followup' | 'meeting' | 'outstanding' | 'quote_expiry' | 'target_expiry' | 'payment_due' | 'system';

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  entity_type?: string;
  entity_id?: string;
  is_read: boolean;
  is_urgent: boolean;
  created_at: string;
}

// ─── Attachments ─────────────────────────────────────────────
export interface Attachment {
  id: string;
  entity_type: string;
  entity_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  file_url: string;
  category?: string; // 'brochure' | 'company_profile' | 'proposal' | 'catalogue' | 'certificate' | 'other'
  uploaded_by: string;
  created_at: string;
}

// ─── Email Templates ─────────────────────────────────────────
export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: string; // 'intro' | 'brochure' | 'proposal' | 'quotation' | 'follow_up' | 'reminder' | 'payment' | 'thank_you'
  variables: string[]; // ['{{CustomerName}}', '{{Company}}', ...]
  attachment_ids?: string[];
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

// ─── Bulk Upload ─────────────────────────────────────────────
export type BulkUploadStatus = 'pending' | 'validating' | 'preview' | 'importing' | 'completed' | 'failed' | 'rolled_back';

export interface BulkUpload {
  id: string;
  entity_type: string;
  file_name: string;
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  duplicate_rows: number;
  imported_rows: number;
  status: BulkUploadStatus;
  column_mapping?: Record<string, string>;
  errors?: Array<{ row: number; field: string; message: string }>;
  uploaded_by: string;
  created_at: string;
  completed_at?: string;
}

// ─── Saved Views / Filters ───────────────────────────────────
export interface SavedView {
  id: string;
  name: string;
  module: string;
  filters: Record<string, unknown>;
  sort?: { field: string; direction: 'asc' | 'desc' };
  columns?: string[];
  is_default: boolean;
  user_id: string;
  created_at: string;
}

// ─── Dashboard Widgets ───────────────────────────────────────
export interface DashboardWidget {
  id: string;
  user_id: string;
  widget_type: string;
  position: number;
  size: 'sm' | 'md' | 'lg' | 'xl';
  is_visible: boolean;
  config?: Record<string, unknown>;
}

// ─── Follow-up Reminder ──────────────────────────────────────
export type ReminderAction = 'done' | 'rescheduled' | 'skipped' | 'cannot_contact' | 'remind_later' | 'cancelled';

export interface FollowUpReminder {
  id: string;
  lead_id: string;
  lead?: Lead;
  scheduled_date: string;
  scheduled_time?: string;
  action?: ReminderAction;
  action_date?: string;
  rescheduled_to?: string;
  notes?: string;
  created_by: string;
  created_at: string;
}

// ─── Notes ───────────────────────────────────────────────────
export type NoteType = 'internal' | 'customer' | 'private';

export interface Note {
  id: string;
  lead_id: string;
  type: NoteType;
  content: string;
  /** Headline shown above the note body, e.g. "12-Jul-2026 — Follow Up - L" */
  title?: string;
  /** Set when the note was produced by recording a call. */
  call_date?: string;
  resolution_code?: string;
  is_pinned: boolean;
  created_by: string;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
}

// ─── Call Log ────────────────────────────────────────────────
export type CallDirection = 'incoming' | 'outgoing' | 'missed';

export interface CallLog {
  id: string;
  lead_id: string;
  direction: CallDirection;
  contact_name: string;
  phone: string;
  duration_seconds?: number;
  outcome?: string;
  notes?: string;
  created_by: string;
  created_at: string;
}

// ─── Payment Terms ───────────────────────────────────────────
export interface PaymentTerm {
  id: string;
  name: string;
  milestones: PaymentMilestone[];
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export interface PaymentMilestone {
  id: string;
  description: string;
  percentage: number;
  due_days: number;
  sequence: number;
}

// ─── Auto Numbering ─────────────────────────────────────────
export interface AutoNumberConfig {
  prefix: string;
  current: number;
  pad_length: number;
}

// ─── Favorites / Starred ────────────────────────────────────
export interface Favorite {
  id: string;
  entity_type: string;
  entity_id: string;
  label: string;
  created_at: string;
}

