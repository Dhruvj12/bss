import { z } from 'zod';

// ─── Phone validation (India +91) ───────────────────────────
export const phoneSchema = z
  .string()
  .transform((val) => val.replace(/\D/g, ''))
  .refine((val) => {
    if (!val) return true; // optional
    const digits = val.startsWith('91') ? val.slice(2) : val;
    return /^[6-9]\d{9}$/.test(digits);
  }, 'Enter a valid 10-digit Indian mobile number');

export const phoneRequiredSchema = z
  .string()
  .min(1, 'Phone number is required')
  .transform((val) => val.replace(/\D/g, ''))
  .refine((val) => {
    const digits = val.startsWith('91') ? val.slice(2) : val;
    return /^[6-9]\d{9}$/.test(digits);
  }, 'Enter a valid 10-digit Indian mobile number');

// ─── Email validation ───────────────────────────────────────
export const emailSchema = z
  .string()
  .email('Enter a valid email address')
  .or(z.literal(''));

export const emailRequiredSchema = z
  .string()
  .min(1, 'Email is required')
  .email('Enter a valid email address');

// ─── GSTIN ──────────────────────────────────────────────────
// Fifteen characters: two state digits, a ten-character PAN, an entity
// digit, a fixed 'Z', and a checksum character.
export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .max(15, 'A GSTIN is 15 characters')
  .refine((v) => v === '' || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(v),
    'Enter a valid 15-character GSTIN')
  .or(z.literal(''));

// ─── Common field schemas ───────────────────────────────────
export const requiredString = (field: string) =>
  z.string().min(1, `${field} is required`).trim();

export const optionalString = z.string().optional().or(z.literal(''));

export const positiveNumber = (field: string) =>
  z.number({ invalid_type_error: `${field} must be a number` }).min(0, `${field} must be positive`);

export const requiredNumber = (field: string) =>
  z.number({ invalid_type_error: `${field} must be a number` }).min(1, `${field} is required`);

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');

// ─── Lead form schema ───────────────────────────────────────
export const leadFormSchema = z.object({
  organization: requiredString('Organization'),
  contact_name: requiredString('Contact name'),
  contact_phone: phoneSchema,
  contact_email: emailSchema,
  department: optionalString,
  address: optionalString,
  referred_by: optionalString,
  salesperson_id: requiredString('Salesperson'),
  product_ids: z.array(z.string()).min(0),
  source_id: optionalString,
  industry_id: optionalString,
  region_id: optionalString,
  priority_id: optionalString,
  customer_type_id: optionalString,
  notes: optionalString,
  follow_up_date: optionalString,
});

export type LeadFormData = z.infer<typeof leadFormSchema>;

// ─── Meeting form schema ────────────────────────────────────
export const meetingFormSchema = z.object({
  customer_name: requiredString('Customer'),
  contact_person: requiredString('Contact person'),
  meeting_type: requiredString('Meeting type') as z.ZodType<string>,
  date: requiredString('Date'),
  time: requiredString('Time'),
  salesperson_id: requiredString('Salesperson'),
  purpose: optionalString,
  notes: optionalString,
  location: optionalString,
  lead_id: optionalString,
});

export type MeetingFormData = z.infer<typeof meetingFormSchema>;

// ─── Meeting completion schema ──────────────────────────────
export const meetingCompleteSchema = z.object({
  outcome: requiredString('Outcome'),
  notes: optionalString,
  next_action: optionalString,
});

export type MeetingCompleteData = z.infer<typeof meetingCompleteSchema>;

// ─── Quotation form schema ──────────────────────────────────
export const quotationLineItemSchema = z.object({
  product_id: requiredString('Product'),
  quantity: z.number().min(1, 'Quantity required'),
  unit_price: z.number().min(0, 'Price required'),
  discount_percent: z.number().min(0).max(100).default(0),
  gst_rate: z.number().min(0).max(100).default(18),
});

export const quotationFormSchema = z.object({
  lead_id: requiredString('Lead'),
  date: requiredString('Date'),
  valid_until: optionalString,
  salesperson_id: requiredString('Salesperson'),
  line_items: z.array(quotationLineItemSchema).min(1, 'Add at least one item'),
  notes: optionalString,
  terms: optionalString,
});

export type QuotationFormData = z.infer<typeof quotationFormSchema>;

// ─── Payment form schema ────────────────────────────────────
export const paymentFormSchema = z.object({
  lead_id: requiredString('Customer'),
  date: requiredString('Date'),
  amount: z.number().min(1, 'Amount required'),
  payment_type: requiredString('Payment type'),
  payment_mode: requiredString('Payment mode'),
  reference_number: optionalString,
  invoice_number: optionalString,
  bank_name: optionalString,
  remarks: optionalString,
});

export type PaymentFormData = z.infer<typeof paymentFormSchema>;

// ─── Channel Partner schema ─────────────────────────────────
export const channelPartnerFormSchema = z.object({
  organization: requiredString('Organization'),
  contact_person: requiredString('Contact person'),
  phone: phoneSchema,
  email: emailSchema,
  product_ids: z.array(z.string()),
  source_id: optionalString,
  salesperson_id: requiredString('Salesperson'),
  target_enquiries: z.number().min(0).default(0),
  target_sales: z.number().min(0).default(0),
  deposit: z.number().min(0).default(0),
  commission_percent: z.number().min(0).max(100).optional(),
  notes: optionalString,
});

export type ChannelPartnerFormData = z.infer<typeof channelPartnerFormSchema>;

// ─── Target form schema ─────────────────────────────────────
export const targetFormSchema = z.object({
  name: requiredString('Target name'),
  period: requiredString('Period'),
  start_date: requiredString('Start date'),
  end_date: requiredString('End date'),
  salesperson_id: optionalString,
  collection: z.number().min(0).default(0),
  sales: z.number().min(0).default(0),
  po_value: z.number().min(0).default(0),
  quote_value: z.number().min(0).default(0),
  new_prospects: z.number().min(0).default(0),
  existing_customers: z.number().min(0).default(0),
  calls: z.number().min(0).default(0),
  meetings: z.number().min(0).default(0),
  new_customers: z.number().min(0).default(0),
});

export type TargetFormData = z.infer<typeof targetFormSchema>;

// ─── Company settings schema ────────────────────────────────
export const companySettingsSchema = z.object({
  company_name: requiredString('Company name'),
  address: optionalString,
  city: optionalString,
  state: optionalString,
  pincode: optionalString,
  gstin: gstinSchema,
  pan: optionalString,
  phone: phoneSchema,
  email: emailSchema,
  website: optionalString,
});

export type CompanySettingsData = z.infer<typeof companySettingsSchema>;

// ─── Email settings schema ──────────────────────────────────
export const emailSettingsSchema = z.object({
  smtp_host: requiredString('SMTP host'),
  smtp_port: z.number().min(1).max(65535),
  smtp_user: requiredString('SMTP user'),
  smtp_password: requiredString('SMTP password'),
  from_email: emailRequiredSchema,
  from_name: requiredString('From name'),
  default_cc: emailSchema,
  default_bcc: emailSchema,
  email_signature: optionalString,
});

export type EmailSettingsData = z.infer<typeof emailSettingsSchema>;

// ─── Resolution schema ──────────────────────────────────────
export const resolutionFormSchema = z.object({
  stage: requiredString('Stage'),
  name: requiredString('Resolution name'),
  code: requiredString('Resolution code'),
  advances_stage: z.boolean().default(false),
});

export type ResolutionFormData = z.infer<typeof resolutionFormSchema>;
