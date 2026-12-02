import type { CRMStage, Resolution } from '@/types';

// ─── Navigation ──────────────────────────────────────────────
// The application is organised into six business categories. The sidebar
// shows only these six; a category's sub-modules are revealed once you are
// inside it, so the user is never asked to read twenty menu items at once.
export interface NavItem {
  key: string;
  label: string;
  icon: string; // lucide icon name
  path: string;
  /** One line explaining what the page answers — shown on category landings. */
  blurb?: string;
  children?: NavItem[];
  roles?: string[];
}

export interface NavCategory {
  key: string;
  label: string;
  icon: string;
  /** Where the category itself lands. */
  path: string;
  /** The one question this category answers. */
  purpose: string;
  children: NavItem[];
  roles?: string[];
}

export const NAV_CATEGORIES: NavCategory[] = [
  {
    key: 'performance',
    label: 'Performance',
    icon: 'LayoutDashboard',
    path: '/',
    purpose: 'How is my business performing against what it promised?',
    children: [
      { key: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', path: '/', blurb: 'The whole business on one screen' },
      { key: 'promised', label: 'Promised Vs Actual', icon: 'Target', path: '/performance', blurb: 'The heart of the system' },
    ],
  },
  {
    key: 'crm',
    label: 'Leads & CRM',
    icon: 'Users',
    path: '/leads',
    purpose: 'Who am I selling to, and what happens next?',
    children: [
      { key: 'leads', label: 'Leads', icon: 'UserPlus', path: '/leads', blurb: 'Every enquiry, newest first' },
      { key: 'pipeline', label: 'Pipeline', icon: 'Users', path: '/crm', blurb: 'Where each deal stands' },
      { key: 'customers', label: 'Customers', icon: 'Users', path: '/customers', blurb: 'Organisations you have won' },
      { key: 'meetings', label: 'Meetings', icon: 'Calendar', path: '/meetings', blurb: 'Scheduled and completed visits' },
      { key: 'calendar', label: 'Follow-Ups', icon: 'CalendarDays', path: '/calendar', blurb: 'What is due, day by day' },
      { key: 'channel', label: 'Channel Partners', icon: 'Handshake', path: '/channel-partners', blurb: 'Partner-sourced business' },
      { key: 'done', label: 'Done Deals', icon: 'CheckCircle2', path: '/done-deals', blurb: 'Every deal paid for in full' },
      { key: 'archive', label: 'Archived', icon: 'Package', path: '/archived', blurb: 'Closed and dormant leads' },
    ],
  },
  {
    key: 'orders',
    label: 'Order Processing',
    icon: 'ShoppingCart',
    path: '/orders',
    purpose: 'Where is each order in the pipeline?',
    children: [
      { key: 'orders_flow', label: 'Order Flow', icon: 'Workflow', path: '/orders', blurb: 'Quote to completion at a glance' },
      { key: 'quotes', label: 'Quotations', icon: 'FileText', path: '/quotations', blurb: 'What we have offered' },
      { key: 'po', label: 'Purchase Orders', icon: 'CreditCard', path: '/purchase-orders', blurb: 'What the customer has confirmed' },
      { key: 'so', label: 'Sales Orders', icon: 'ShoppingCart', path: '/sales-orders', blurb: 'What we have committed to deliver' },
      { key: 'products', label: 'Products / Services', icon: 'Package', path: '/products', blurb: 'What sells, and to whom' },
    ],
  },
  {
    key: 'collections',
    label: 'Collections',
    icon: 'IndianRupee',
    path: '/outstanding',
    purpose: 'What money is owed, and when does it arrive?',
    children: [
      { key: 'outstanding', label: 'Outstanding', icon: 'AlertCircle', path: '/outstanding', blurb: 'Receivables and overdue' },
      { key: 'collection', label: 'Collections', icon: 'IndianRupee', path: '/collection', blurb: 'Scheduled and received payments' },
    ],
  },
  {
    // Where you go once the headline number has raised a question. Set
    // Targets is deliberately not here — planning is configuration, so it
    // sits under Admin with everything else that defines how the year runs.
    key: 'details',
    label: 'Details',
    icon: 'BarChart3',
    path: '/reports',
    purpose: 'What is behind the number?',
    children: [
      { key: 'reports', label: 'Reports', icon: 'BarChart3', path: '/reports', blurb: 'Export and analyse' },
      { key: 'heatmap', label: 'Heat Map', icon: 'Grid3x3', path: '/heatmap', blurb: 'Product coverage by customer' },
    ],
  },
  {
    key: 'admin',
    label: 'Admin',
    icon: 'Settings',
    path: '/admin',
    purpose: 'How is the business configured?',
    children: [
      { key: 'config', label: 'Configuration', icon: 'Settings', path: '/admin', blurb: 'Every business setting' },
      // Planning is configuration, but it is a whole guided flow rather than
      // a setting — so it gets its own tab rather than a tile inside one.
      { key: 'targets', label: 'Set Targets', icon: 'Flag', path: '/targets', blurb: 'Plan the numbers you will chase' },
      { key: 'audit', label: 'Audit Log', icon: 'Shield', path: '/audit-log', blurb: 'Who changed what' },
    ],
  },
];

/** Flat list of every navigable page — used by global search and breadcrumbs. */
export const NAV_ITEMS: NavItem[] = NAV_CATEGORIES.flatMap((c) =>
  c.children.length
    ? c.children.map((ch) => ({ ...ch, roles: c.roles }))
    : [{ key: c.key, label: c.label, icon: c.icon, path: c.path, roles: c.roles }],
);

/** Which category a path belongs to — drives the sidebar and the breadcrumb. */
export function categoryForPath(pathname: string): NavCategory {
  if (pathname === '/') return NAV_CATEGORIES[0];
  let best: NavCategory = NAV_CATEGORIES[0];
  let bestLen = 0;
  for (const cat of NAV_CATEGORIES) {
    for (const p of [cat.path, ...cat.children.map((c) => c.path)]) {
      if (p !== '/' && pathname.startsWith(p) && p.length > bestLen) {
        best = cat;
        bestLen = p.length;
      }
    }
  }
  return best;
}

// ─── Default Resolutions ─────────────────────────────────────
export const DEFAULT_RESOLUTIONS: Omit<Resolution, 'id' | 'created_at'>[] = [
  // Lead
  { stage: 'Lead', name: 'Ringing', code: 'Ringing - L', advances_stage: false, is_active: true, sort_order: 1 },
  { stage: 'Lead', name: 'No Answer', code: 'No Answer - L', advances_stage: false, is_active: true, sort_order: 2 },
  { stage: 'Lead', name: 'Call Back', code: 'Call Back - L', advances_stage: false, is_active: true, sort_order: 3 },
  { stage: 'Lead', name: 'Wrong Number', code: 'Wrong Number - L', advances_stage: false, is_active: true, sort_order: 4 },
  { stage: 'Lead', name: 'DND', code: 'DND - L', advances_stage: false, is_active: true, sort_order: 5 },
  { stage: 'Lead', name: 'Follow Up', code: 'Follow Up - L', advances_stage: false, is_active: true, sort_order: 6 },
  { stage: 'Lead', name: 'Not Interested', code: 'Not Interested - L', advances_stage: false, is_active: true, sort_order: 7 },
  // Prospect
  { stage: 'Prospect', name: 'Meeting Fixed', code: 'Meeting Fixed - P', advances_stage: true, is_active: true, sort_order: 1 },
  { stage: 'Prospect', name: 'Meeting Done', code: 'Meeting Done - P', advances_stage: false, is_active: true, sort_order: 2 },
  { stage: 'Prospect', name: 'Requirement Received', code: 'Requirement Received - P', advances_stage: false, is_active: true, sort_order: 3 },
  { stage: 'Prospect', name: 'Requirement Pending', code: 'Requirement Pending - P', advances_stage: false, is_active: true, sort_order: 4 },
  { stage: 'Prospect', name: 'Follow Up', code: 'Follow Up - P', advances_stage: false, is_active: true, sort_order: 5 },
  // Approach
  { stage: 'Approach', name: 'Brochure Sent', code: 'Brochure Sent - A', advances_stage: false, is_active: true, sort_order: 1 },
  { stage: 'Approach', name: 'Intro Mail Sent', code: 'Intro Mail Sent - A', advances_stage: false, is_active: true, sort_order: 2 },
  { stage: 'Approach', name: 'Company Profile Sent', code: 'Company Profile Sent - A', advances_stage: false, is_active: true, sort_order: 3 },
  { stage: 'Approach', name: 'Proposal Sent', code: 'Proposal Sent - A', advances_stage: false, is_active: true, sort_order: 4 },
  { stage: 'Approach', name: 'Quote Sent', code: 'Quote Sent - A', advances_stage: true, is_active: true, sort_order: 5 },
  { stage: 'Approach', name: 'Demo Scheduled', code: 'Demo Scheduled - A', advances_stage: false, is_active: true, sort_order: 6 },
  { stage: 'Approach', name: 'Demo Completed', code: 'Demo Completed - A', advances_stage: true, is_active: true, sort_order: 7 },
  // Negotiation
  { stage: 'Negotiation', name: 'Quote Revised', code: 'Quote Revised - N', advances_stage: false, is_active: true, sort_order: 1 },
  { stage: 'Negotiation', name: 'Commercial Discussion', code: 'Commercial Discussion - N', advances_stage: false, is_active: true, sort_order: 2 },
  { stage: 'Negotiation', name: 'PO Received', code: 'PO Received - N', advances_stage: true, is_active: true, sort_order: 3 },
  { stage: 'Negotiation', name: 'LOI Received', code: 'LOI Received - N', advances_stage: false, is_active: true, sort_order: 4 },
  { stage: 'Negotiation', name: 'Verbal Yes', code: 'Verbal Yes - N', advances_stage: false, is_active: true, sort_order: 5 },
  { stage: 'Negotiation', name: 'On Hold', code: 'On Hold - N', advances_stage: false, is_active: true, sort_order: 6 },
  { stage: 'Negotiation', name: 'Lost', code: 'Lost - N', advances_stage: false, is_active: true, sort_order: 7 },
  // Order
  { stage: 'Order', name: 'SO Issued', code: 'SO Issued - O', advances_stage: false, is_active: true, sort_order: 1 },
  { stage: 'Order', name: 'Advance Received', code: 'Advance Received - O', advances_stage: false, is_active: true, sort_order: 2 },
  { stage: 'Order', name: 'Production Started', code: 'Production Started - O', advances_stage: false, is_active: true, sort_order: 3 },
  { stage: 'Order', name: 'Dispatch Ready', code: 'Dispatch Ready - O', advances_stage: false, is_active: true, sort_order: 4 },
  { stage: 'Order', name: 'Delivered', code: 'Delivered - O', advances_stage: true, is_active: true, sort_order: 5 },
  // Collection
  { stage: 'Collection', name: 'Partial Payment', code: 'Partial Payment - C', advances_stage: false, is_active: true, sort_order: 1 },
  { stage: 'Collection', name: 'Full Payment Received', code: 'Full Payment Received - C', advances_stage: false, is_active: true, sort_order: 2 },
  { stage: 'Collection', name: 'Outstanding Pending', code: 'Outstanding Pending - C', advances_stage: false, is_active: true, sort_order: 3 },
  { stage: 'Collection', name: 'Collection Closed', code: 'Collection Closed - C', advances_stage: false, is_active: true, sort_order: 4 },
];

// ─── Chart Colors ────────────────────────────────────────────
export const CHART_COLORS = [
  '#DC2626', '#3b82f6', '#f59e0b', '#16a34a', '#8b5cf6',
  '#06b6d4', '#ec4899', '#f97316', '#14b8a6', '#6366f1',
];

// ─── Stage colors ────────────────────────────────────────────
export const STAGE_COLOR_MAP: Record<CRMStage, string> = {
  Lead: '#6b7280',
  Prospect: '#8b5cf6',
  Approach: '#3b82f6',
  Negotiation: '#f59e0b',
  Order: '#16a34a',
  Collection: '#06b6d4',
};

// ─── Payment modes ───────────────────────────────────────────
export const PAYMENT_MODES = ['NEFT', 'RTGS', 'Cheque', 'Cash', 'UPI', 'DD', 'Credit Card', 'Debit Card'] as const;
export const PAYMENT_TYPES = ['Advance', 'Partial Payment', 'Full Payment'] as const;

// ─── Meeting types ───────────────────────────────────────────
export const MEETING_TYPES = ['New Prospect', 'Existing Customer', 'Channel Partner'] as const;

// ─── Heat map values ─────────────────────────────────────────
export const HEATMAP_VALUES = ['Purchased', 'Interested', 'Opportunity', 'Competitor', 'N/A'] as const;

// ─── Quotation statuses ─────────────────────────────────────
export const QUOTATION_STATUSES = ['Draft', 'Sent', 'Pending', 'Revised', 'Accepted', 'Rejected', 'Expired'] as const;

// ─── Roles with labels ──────────────────────────────────────
export const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'director', label: 'Director' },
  { value: 'sales_manager', label: 'Sales Manager' },
  { value: 'sales_executive', label: 'Sales Executive' },
  { value: 'finance', label: 'Finance' },
  { value: 'operations', label: 'Operations' },
  { value: 'viewer', label: 'Viewer' },
] as const;

// ─── Target periods ─────────────────────────────────────────
export const TARGET_PERIODS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'custom', label: 'Custom Date Range' },
] as const;

// ─── Bulk upload entity types ───────────────────────────────
export const BULK_UPLOAD_ENTITIES = [
  'Lead', 'Meeting', 'Product', 'Channel Partner',
] as const;
