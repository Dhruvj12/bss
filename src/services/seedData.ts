import { uid } from '@/utils';
import type {
  Resolution, MasterItem, CompanySettings, EmailSettings, User,
} from '@/types';

/**
 * Starting state for a brand-new installation.
 *
 * Nothing here is business data. There are no entities, verticals, products,
 * salespersons, leads, meetings, channel partners or enquiries — those are
 * the mandatory steps the setup wizard walks the user through, and they
 * start empty so the application opens as if for the very first time.
 *
 * What remains is configuration a business would otherwise have to retype
 * before it could work at all: the CRM stage resolutions, and the master
 * pick-lists behind the lead and meeting forms. Every one of them is
 * editable in Admin → Configuration.
 */

// ─── Helper ──────────────────────────────────────────────────
const mi = (name: string, i: number): MasterItem => ({
  id: uid(), name, is_active: true, sort_order: i, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
});

// ─── Company ─────────────────────────────────────────────────
export const SEED_COMPANY: CompanySettings = {
  id: uid(),
  company_name: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  phone: '',
  email: '',
  website: '',
  financial_year_start: '04-01',
  is_configured: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const SEED_EMAIL: EmailSettings = {
  id: uid(),
  smtp_host: '',
  smtp_port: 587,
  smtp_user: '',
  smtp_password: '',
  from_email: '',
  from_name: '',
  is_configured: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

// ─── Admin User ──────────────────────────────────────────────
export const SEED_USER: User = {
  id: uid(),
  email: 'admin@bss.in',
  full_name: 'Admin User',
  role: 'admin',
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

// ─── Master Data ─────────────────────────────────────────────
export const SEED_BUSINESS_TYPES: MasterItem[] = [
  'Manufacturer', 'Distributor', 'Dealer', 'System Integrator', 'End User', 'Contractor', 'Consultant',
].map((n, i) => mi(n, i));

export const SEED_BUSINESS_CATEGORIES: MasterItem[] = [
  'Enterprise', 'SME', 'Government', 'Institutional', 'Startup',
].map((n, i) => mi(n, i));

export const SEED_INDUSTRIES: MasterItem[] = [
  'Education', 'Healthcare', 'Government', 'Research', 'Pharma', 'Manufacturing', 'Defence',
].map((n, i) => mi(n, i));

export const SEED_REGIONS: MasterItem[] = [
  'Mumbai', 'Pune', 'Delhi NCR', 'Bangalore', 'Chennai', 'Hyderabad', 'Kolkata',
].map((n, i) => mi(n, i));

export const SEED_SOURCES: MasterItem[] = [
  'Reference', 'Walk In', 'Website', 'Social Media', 'Channel Partner', 'Exhibition', 'Cold Call', 'Government Tender',
].map((n, i) => mi(n, i));

export const SEED_PRIORITIES: MasterItem[] = [
  'High', 'Medium', 'Low',
].map((n, i) => mi(n, i));

export const SEED_DEPARTMENTS: MasterItem[] = [
  'Pathology', 'Microbiology', 'Chemistry', 'Biology', 'Biosciences', 'Quality Control', 'R&D', 'Procurement',
].map((n, i) => mi(n, i));

export const SEED_CUSTOMER_TYPES: MasterItem[] = [
  'Direct', 'Channel', 'Government', 'OEM',
].map((n, i) => mi(n, i));

// ─── Resolutions ─────────────────────────────────────────────
export const SEED_RESOLUTIONS: Resolution[] = [
  // Lead
  { stage: 'Lead', name: 'Ringing', code: 'Ringing - L', advances_stage: false, sort_order: 1 },
  { stage: 'Lead', name: 'No Answer', code: 'No Answer - L', advances_stage: false, sort_order: 2 },
  { stage: 'Lead', name: 'Call Back', code: 'Call Back - L', advances_stage: false, sort_order: 3 },
  { stage: 'Lead', name: 'Wrong Number', code: 'Wrong Number - L', advances_stage: false, sort_order: 4 },
  { stage: 'Lead', name: 'DND', code: 'DND - L', advances_stage: false, sort_order: 5 },
  { stage: 'Lead', name: 'Follow Up', code: 'Follow Up - L', advances_stage: false, sort_order: 6 },
  { stage: 'Lead', name: 'Not Interested', code: 'Not Interested - L', advances_stage: false, sort_order: 7 },
  { id: 'res-prospect', stage: 'Lead', name: 'Prospect', code: 'Prospect - L', advances_stage: true, sort_order: 0, is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
  // Prospect
  { stage: 'Prospect', name: 'Meeting Fixed', code: 'Meeting Fixed - P', advances_stage: true, sort_order: 1 },
  { stage: 'Prospect', name: 'Meeting Done', code: 'Meeting Done - P', advances_stage: false, sort_order: 2 },
  { stage: 'Prospect', name: 'Requirement Received', code: 'Requirement Received - P', advances_stage: false, sort_order: 3 },
  { stage: 'Prospect', name: 'Requirement Pending', code: 'Requirement Pending - P', advances_stage: false, sort_order: 4 },
  { stage: 'Prospect', name: 'Follow Up', code: 'Follow Up - P', advances_stage: false, sort_order: 5 },
  // Approach
  { stage: 'Approach', name: 'Brochure Sent', code: 'Brochure Sent - A', advances_stage: false, sort_order: 1 },
  { stage: 'Approach', name: 'Intro Mail Sent', code: 'Intro Mail Sent - A', advances_stage: false, sort_order: 2 },
  { stage: 'Approach', name: 'Company Profile Sent', code: 'Company Profile Sent - A', advances_stage: false, sort_order: 3 },
  { stage: 'Approach', name: 'Proposal Sent', code: 'Proposal Sent - A', advances_stage: false, sort_order: 4 },
  { stage: 'Approach', name: 'Quote Sent', code: 'Quote Sent - A', advances_stage: true, sort_order: 5 },
  { stage: 'Approach', name: 'Demo Scheduled', code: 'Demo Scheduled - A', advances_stage: false, sort_order: 6 },
  { stage: 'Approach', name: 'Demo Completed', code: 'Demo Completed - A', advances_stage: true, sort_order: 7 },
  // Negotiation
  { stage: 'Negotiation', name: 'Quote Revised', code: 'Quote Revised - N', advances_stage: false, sort_order: 1 },
  { stage: 'Negotiation', name: 'Commercial Discussion', code: 'Commercial Discussion - N', advances_stage: false, sort_order: 2 },
  { stage: 'Negotiation', name: 'PO Received', code: 'PO Received - N', advances_stage: true, sort_order: 3 },
  { stage: 'Negotiation', name: 'LOI Received', code: 'LOI Received - N', advances_stage: false, sort_order: 4 },
  { stage: 'Negotiation', name: 'Verbal Yes', code: 'Verbal Yes - N', advances_stage: false, sort_order: 5 },
  { stage: 'Negotiation', name: 'On Hold', code: 'On Hold - N', advances_stage: false, sort_order: 6 },
  { stage: 'Negotiation', name: 'Lost', code: 'Lost - N', advances_stage: false, sort_order: 7 },
  // Order
  { stage: 'Order', name: 'SO Issued', code: 'SO Issued - O', advances_stage: false, sort_order: 1 },
  { stage: 'Order', name: 'Advance Received', code: 'Advance Received - O', advances_stage: false, sort_order: 2 },
  { stage: 'Order', name: 'Production Started', code: 'Production Started - O', advances_stage: false, sort_order: 3 },
  { stage: 'Order', name: 'Dispatch Ready', code: 'Dispatch Ready - O', advances_stage: false, sort_order: 4 },
  { stage: 'Order', name: 'Delivered', code: 'Delivered - O', advances_stage: true, sort_order: 5 },
  // Collection
  { stage: 'Collection', name: 'Partial Payment', code: 'Partial Payment - C', advances_stage: false, sort_order: 1 },
  { stage: 'Collection', name: 'Full Payment Received', code: 'Full Payment Received - C', advances_stage: false, sort_order: 2 },
  { stage: 'Collection', name: 'Outstanding Pending', code: 'Outstanding Pending - C', advances_stage: false, sort_order: 3 },
  { stage: 'Collection', name: 'Collection Closed', code: 'Collection Closed - C', advances_stage: false, sort_order: 4 },
].map((r) => ({ ...r, id: (r as any).id || uid(), is_active: (r as any).is_active ?? true, created_at: new Date().toISOString() })) as Resolution[];
