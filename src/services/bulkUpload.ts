// ═══════════════════════════════════════════════════════════════
// BULK UPLOAD — Leads, Channel Partners, Meetings and Products
// ───────────────────────────────────────────────────────────────
// The same five steps everywhere in the application:
//
//     Get Sheet → Upload Excel → Preview → Validate → Import
//
// The sheet handed out is a real .xlsx with in-cell dropdowns built from
// the masters already configured, so a salesperson, source, industry or
// product can only be picked, never mistyped. Nothing is written to the
// store while parsing — the caller previews the result and applies it.
// ═══════════════════════════════════════════════════════════════
import * as XLSX from 'xlsx';
import { uid, todayISO, downloadBlob } from '@/utils';
import { COUNTRIES, STATES } from '@/utils/locationData';
import { normalisePhoneIN } from '@/utils';
import type {
  Lead, ChannelPartner, MasterItem, Salesperson, Product, ChannelStatus,
  Meeting, MeetingType, MeetingStatus, Vertical,
} from '@/types';

// ─── What a parse produces ───────────────────────────────────

export interface PreviewRow {
  /** Cell values in the order of `columns`, for the preview table. */
  cells: string[];
  /** Why this row cannot be imported. Blank rows are dropped, not reported. */
  error?: string;
  /** Matches something already in the application — skipped on import. */
  duplicate?: boolean;
}

export interface ParsedSheet<T> {
  columns: string[];
  rows: PreviewRow[];
  /** Only the rows that will actually be created. */
  records: T[];
  totals: { total: number; valid: number; errors: number; duplicates: number };
}

/** Everything a sheet needs to know about what is already configured. */
export interface Masters {
  salespersons: Salesperson[];
  sources: MasterItem[];
  industries: MasterItem[];
  regions: MasterItem[];
  priorities: MasterItem[];
  products: Product[];
  channels: ChannelPartner[];
  leads: Lead[];
  /** Meetings and products need these two; the other sheets ignore them. */
  verticals?: Vertical[];
  meetings?: Meeting[];
}

// ─── Column definitions ──────────────────────────────────────

const LEAD_COLUMNS = [
  'Organisation', 'Contact Name', 'Phone', 'Email', 'Department',
  'Country', 'State', 'City', 'Salesperson', 'Lead Source', 'Channel Partner',
  'Industry', 'Region', 'Products / Services', 'Priority', 'Customer Type',
  'Next Follow-up', 'Notes',
] as const;

const CP_COLUMNS = [
  'Organisation', 'Contact Person', 'Phone', 'Email', 'Salesperson',
  'Products / Services', 'Status', 'Target Enquiries', 'Target Sales',
  'Deposit', 'Commission %', 'Notes',
] as const;

const MEETING_COLUMNS = [
  'Date', 'Time', 'Customer', 'Contact Person', 'Salesperson',
  'Meeting Type', 'Status', 'Location', 'Purpose', 'Outcome', 'Notes',
] as const;

const PRODUCT_COLUMNS = [
  'Product / Service Name', 'Vertical', 'Price', 'Unit', 'HSN Code', 'GST %',
  'Dealer Discount %', 'Discount %', 'Description',
] as const;

const CHANNEL_STATUSES: ChannelStatus[] = [
  'To Contact', 'In Discussion', 'Proposal Sent', 'Contract Signed', 'Active', 'Inactive', 'Lost',
];

const MEETING_TYPE_VALUES: MeetingType[] = ['New Prospect', 'Existing Customer', 'Channel Partner'];

const MEETING_STATUS_VALUES: MeetingStatus[] = [
  'Scheduled', 'Completed', 'Cancelled', 'No Show', 'Not Attended', 'Rescheduled',
];

// ─── Small helpers ───────────────────────────────────────────

const norm = (v: unknown) => String(v ?? '').trim();
const lower = (v: unknown) => norm(v).toLowerCase();
const num = (v: unknown) => {
  const n = Number(norm(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const colLetter = (i: number) => String.fromCharCode(65 + i);

/** Read a column by heading, tolerating case and stray spaces. */
function cell(row: Record<string, unknown>, heading: string): string {
  const hit = Object.keys(row).find((k) => k.trim().toLowerCase() === heading.toLowerCase());
  return hit ? norm(row[hit]) : '';
}

/** Resolve a master by name, so the sheet can carry names rather than ids. */
function idByName<T extends { id: string; name: string }>(items: T[], name: string): string {
  if (!name) return '';
  return items.find((i) => i.name.trim().toLowerCase() === name.trim().toLowerCase())?.id || '';
}

/** A date typed into Excel arrives as a serial number, a Date, or text. */
function toISODate(value: string): string {
  const raw = norm(value);
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const serial = Number(raw);
  if (Number.isFinite(serial) && serial > 20000 && serial < 80000) {
    // Excel counts days from 1899-12-30.
    const d = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}

// ─── Sheet generation ────────────────────────────────────────

const HEADER_STYLE = {
  font: { bold: true, color: { argb: 'FFFFFFFF' } },
  fill: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF1F2937' } },
};
const NOTE_STYLE = { font: { italic: true, size: 9, color: { argb: 'FF6B7280' } } };

const DATA_ROWS = 500;

/**
 * Write the pick-lists onto a hidden sheet and hand back a helper that
 * attaches one of them to a whole column as a dropdown.
 */
async function buildSheet(
  sheetName: string,
  columns: readonly string[],
  note: string,
  lists: Record<string, string[]>,
  attach: Record<string, string>,
): Promise<ArrayBuffer> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();

  const ws = wb.addWorksheet(sheetName);
  ws.columns = columns.map(() => ({ width: 24 }));
  columns.forEach((c, i) => {
    const target = ws.getCell(`${colLetter(i)}1`);
    target.value = c;
    Object.assign(target, HEADER_STYLE);
  });
  ws.getCell(`${colLetter(columns.length + 1)}1`).value = note;
  Object.assign(ws.getCell(`${colLetter(columns.length + 1)}1`), NOTE_STYLE);

  // The lists live out of the way; Excel reads them through defined names.
  const hidden = wb.addWorksheet('Lists', { state: 'veryHidden' });
  Object.entries(lists).forEach(([name, values], index) => {
    const letter = colLetter(index);
    values.forEach((v, i) => { hidden.getCell(`${letter}${i + 1}`).value = v; });
    if (values.length) wb.definedNames.add(`Lists!$${letter}$1:$${letter}$${values.length}`, name);
  });

  const validations = (ws as unknown as { dataValidations: { add(r: string, rule: unknown): void } }).dataValidations;
  Object.entries(attach).forEach(([column, listName]) => {
    const index = columns.indexOf(column);
    if (index < 0 || !lists[listName]?.length) return;
    validations.add(`${colLetter(index)}2:${colLetter(index)}${DATA_ROWS}`, {
      type: 'list', allowBlank: true,
      formulae: [`=${listName}`],
      showErrorMessage: false,
    });
  });

  return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}

const names = <T extends { name: string }>(items: T[]) => items.map((i) => i.name).filter(Boolean);

export async function downloadLeadSheet(m: Masters): Promise<void> {
  const buf = await buildSheet(
    'Leads',
    LEAD_COLUMNS,
    'Organisation and Contact Name are required. Everything else is optional. '
      + 'Salesperson, Lead Source, Industry, Region, Priority, Country and Customer Type are dropdowns. '
      + 'Put several products in one cell separated by commas. Dates are yyyy-mm-dd.',
    {
      Salespersons: names(m.salespersons),
      Sources: names(m.sources),
      Industries: names(m.industries),
      Regions: names(m.regions),
      Priorities: names(m.priorities),
      Countries: COUNTRIES,
      Partners: m.channels.map((c) => c.organization).filter(Boolean),
      CustomerTypes: ['New', 'Existing'],
    },
    {
      Salesperson: 'Salespersons',
      'Lead Source': 'Sources',
      'Channel Partner': 'Partners',
      Industry: 'Industries',
      Region: 'Regions',
      Priority: 'Priorities',
      Country: 'Countries',
      'Customer Type': 'CustomerTypes',
    },
  );
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'BSS-Bulk-Upload-Leads.xlsx',
  );
}

export async function downloadChannelPartnerSheet(m: Masters): Promise<void> {
  const buf = await buildSheet(
    'Channel Partners',
    CP_COLUMNS,
    'Organisation is required. Everything else is optional. Salesperson and Status are dropdowns. '
      + 'Put several products in one cell separated by commas.',
    {
      Salespersons: names(m.salespersons),
      Statuses: CHANNEL_STATUSES,
    },
    { Salesperson: 'Salespersons', Status: 'Statuses' },
  );
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'BSS-Bulk-Upload-Channel-Partners.xlsx',
  );
}

export async function downloadMeetingSheet(m: Masters): Promise<void> {
  const buf = await buildSheet(
    'Meetings',
    MEETING_COLUMNS,
    'Date and Customer are required. Salesperson, Meeting Type and Status are dropdowns. '
      + 'Dates are yyyy-mm-dd and times are 24-hour, such as 14:30. '
      + 'A Customer that matches a lead already on file is linked to it automatically.',
    {
      Salespersons: names(m.salespersons),
      Customers: Array.from(new Set((m.leads || []).map((l) => l.organization).filter(Boolean))),
      MeetingTypes: MEETING_TYPE_VALUES as unknown as string[],
      Statuses: MEETING_STATUS_VALUES as unknown as string[],
    },
    {
      Salesperson: 'Salespersons',
      Customer: 'Customers',
      'Meeting Type': 'MeetingTypes',
      Status: 'Statuses',
    },
  );
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'BSS-Bulk-Upload-Meetings.xlsx',
  );
}

export async function downloadProductSheet(m: Masters): Promise<void> {
  const buf = await buildSheet(
    'Products and Services',
    PRODUCT_COLUMNS,
    'Product / Service Name, Vertical and Price are required. The Entity is inherited from the '
      + 'Vertical and is never entered here. Vertical is a dropdown. '
      + 'Price is the master price — every quotation can still change it.',
    { Verticals: names(m.verticals || []) },
    { Vertical: 'Verticals' },
  );
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'BSS-Bulk-Upload-Products-Services.xlsx',
  );
}

// ─── Parsing ─────────────────────────────────────────────────

/** Read the first sheet whatever it happens to be called. */
function firstSheet(data: ArrayBuffer): Record<string, unknown>[] {
  const wb = XLSX.read(data, { type: 'array' });
  const name = wb.SheetNames[0];
  if (!name) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { defval: '' });
}

/** Names in a comma-separated cell, mapped onto product ids we know. */
function productIds(value: string, products: Product[]): string[] {
  return value.split(',').map((s) => s.trim()).filter(Boolean)
    .map((n) => idByName(products, n)).filter(Boolean);
}

export function parseLeadSheet(data: ArrayBuffer, m: Masters): ParsedSheet<Lead> {
  const raw = firstSheet(data);
  const rows: PreviewRow[] = [];
  const records: Lead[] = [];

  // A lead already exists if the same organisation and contact are on file,
  // or if the phone number is. Re-uploading a sheet then changes nothing.
  const seenOrgContact = new Set(m.leads.map((l) => `${lower(l.organization)}|${lower(l.contact_name)}`));
  const seenPhones = new Set(m.leads.map((l) => norm(l.contact_phone)).filter(Boolean));

  raw.forEach((r) => {
    const organization = cell(r, 'Organisation') || cell(r, 'Organization');
    const contact_name = cell(r, 'Contact Name');
    const phone = normalisePhoneIN(cell(r, 'Phone'));
    const email = cell(r, 'Email');
    const country = cell(r, 'Country') || 'India';
    const state = cell(r, 'State');
    const city = cell(r, 'City');
    const followUp = toISODate(cell(r, 'Next Follow-up'));

    const cells = LEAD_COLUMNS.map((c) => cell(r, c));
    // A wholly blank row is just the end of the data.
    if (!cells.some(Boolean)) return;

    let error = '';
    if (!organization) error = 'Organisation is required';
    else if (!contact_name) error = 'Contact Name is required';
    else if (phone && phone.length !== 10) error = 'Phone must be 10 digits';
    else if (email && !EMAIL_RE.test(email)) error = 'That is not a valid email address';
    else if (state && !(STATES[country] || []).some((s) => s.toLowerCase() === state.toLowerCase())) {
      error = `"${state}" is not a state of ${country}`;
    }

    const key = `${lower(organization)}|${lower(contact_name)}`;
    const duplicate = !error && (seenOrgContact.has(key) || (!!phone && seenPhones.has(phone)));

    rows.push({ cells, error: error || undefined, duplicate });
    if (error || duplicate) return;

    // Claim the keys so two identical rows in one sheet cannot both import.
    seenOrgContact.add(key);
    if (phone) seenPhones.add(phone);

    const stamp = new Date().toISOString();
    records.push({
      id: uid(),
      organization,
      contact_name,
      contact_phone: phone,
      contact_email: email,
      department: cell(r, 'Department'),
      address: [city, state, country].filter(Boolean).join(', '),
      country, state, city,
      salesperson_id: idByName(m.salespersons as unknown as MasterItem[], cell(r, 'Salesperson')),
      source_id: idByName(m.sources, cell(r, 'Lead Source')) || undefined,
      channel_partner_id: m.channels.find(
        (c) => lower(c.organization) === lower(cell(r, 'Channel Partner')),
      )?.id,
      industry_id: idByName(m.industries, cell(r, 'Industry')) || undefined,
      region_id: idByName(m.regions, cell(r, 'Region')) || undefined,
      priority_id: idByName(m.priorities, cell(r, 'Priority')) || undefined,
      product_ids: productIds(cell(r, 'Products / Services'), m.products),
      customer_type: lower(cell(r, 'Customer Type')) === 'existing' ? 'Existing' : 'New',
      stage: 'Lead',
      resolution_code: '',
      bant_budget: '', bant_authority: '', bant_need: '', bant_timeline: '',
      notes: cell(r, 'Notes'),
      follow_up_date: followUp || undefined,
      next_action_date: followUp || undefined,
      last_contact_date: todayISO(),
      created_at: stamp,
      updated_at: stamp,
      quotations: [], meetings: [], activities: [], payments: [],
    } as Lead);
  });

  return {
    columns: [...LEAD_COLUMNS],
    rows,
    records,
    totals: {
      total: rows.length,
      valid: records.length,
      errors: rows.filter((r) => r.error).length,
      duplicates: rows.filter((r) => r.duplicate).length,
    },
  };
}

export function parseChannelPartnerSheet(data: ArrayBuffer, m: Masters): ParsedSheet<ChannelPartner> {
  const raw = firstSheet(data);
  const rows: PreviewRow[] = [];
  const records: ChannelPartner[] = [];

  const seen = new Set(m.channels.map((c) => lower(c.organization)));

  raw.forEach((r) => {
    const organization = cell(r, 'Organisation') || cell(r, 'Organization');
    const phone = normalisePhoneIN(cell(r, 'Phone'));
    const email = cell(r, 'Email');
    const statusText = cell(r, 'Status');

    const cells = CP_COLUMNS.map((c) => cell(r, c));
    if (!cells.some(Boolean)) return;

    let error = '';
    if (!organization) error = 'Organisation is required';
    else if (phone && phone.length !== 10) error = 'Phone must be 10 digits';
    else if (email && !EMAIL_RE.test(email)) error = 'That is not a valid email address';
    else if (statusText && !CHANNEL_STATUSES.some((s) => s.toLowerCase() === statusText.toLowerCase())) {
      error = `"${statusText}" is not one of the partner statuses`;
    }

    const duplicate = !error && seen.has(lower(organization));
    rows.push({ cells, error: error || undefined, duplicate });
    if (error || duplicate) return;

    seen.add(lower(organization));
    const stamp = new Date().toISOString();
    records.push({
      id: uid(),
      organization,
      contact_person: cell(r, 'Contact Person'),
      phone,
      email,
      product_ids: productIds(cell(r, 'Products / Services'), m.products),
      status: (CHANNEL_STATUSES.find((s) => s.toLowerCase() === statusText.toLowerCase()) || 'Active'),
      salesperson_id: idByName(m.salespersons as unknown as MasterItem[], cell(r, 'Salesperson')),
      target_enquiries: num(cell(r, 'Target Enquiries')),
      target_sales: num(cell(r, 'Target Sales')),
      deposit: num(cell(r, 'Deposit')),
      commission_percent: num(cell(r, 'Commission %')) || undefined,
      notes: cell(r, 'Notes'),
      created_at: stamp,
      updated_at: stamp,
    });
  });

  return {
    columns: [...CP_COLUMNS],
    rows,
    records,
    totals: {
      total: rows.length,
      valid: records.length,
      errors: rows.filter((r) => r.error).length,
      duplicates: rows.filter((r) => r.duplicate).length,
    },
  };
}

/** A time typed into Excel arrives as text, or as a fraction of a day. */
function toTime(value: string): string {
  const raw = norm(value);
  if (!raw) return '';
  const asText = raw.match(/^(\d{1,2})[:.](\d{2})/);
  if (asText) {
    const h = Math.min(23, Number(asText[1]));
    const mm = Math.min(59, Number(asText[2]));
    return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  const fraction = Number(raw);
  if (Number.isFinite(fraction) && fraction > 0 && fraction < 1) {
    const mins = Math.round(fraction * 24 * 60);
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  }
  return '';
}

export function parseMeetingSheet(data: ArrayBuffer, m: Masters): ParsedSheet<Meeting> {
  const raw = firstSheet(data);
  const rows: PreviewRow[] = [];
  const records: Meeting[] = [];

  // The same customer, on the same date, at the same time is the same meeting.
  // Re-uploading a sheet therefore adds nothing rather than doubling it.
  const seen = new Set((m.meetings || []).map((x) => `${lower(x.customer_name)}|${x.date}|${x.time}`));

  raw.forEach((r) => {
    const cells = MEETING_COLUMNS.map((c) => cell(r, c));
    if (!cells.some(Boolean)) return;

    const date = toISODate(cell(r, 'Date'));
    const time = toTime(cell(r, 'Time'));
    const customer_name = cell(r, 'Customer');
    const typeText = cell(r, 'Meeting Type');
    const statusText = cell(r, 'Status');

    let error = '';
    if (!customer_name) error = 'Customer is required';
    else if (!cell(r, 'Date')) error = 'Date is required';
    else if (!date) error = 'That is not a date the sheet can read — use yyyy-mm-dd';
    else if (typeText && !MEETING_TYPE_VALUES.some((t) => t.toLowerCase() === typeText.toLowerCase())) {
      error = `"${typeText}" is not one of the meeting types`;
    } else if (statusText && !MEETING_STATUS_VALUES.some((s) => s.toLowerCase() === statusText.toLowerCase())) {
      error = `"${statusText}" is not one of the meeting statuses`;
    }

    const key = `${lower(customer_name)}|${date}|${time}`;
    const duplicate = !error && seen.has(key);

    rows.push({ cells, error: error || undefined, duplicate });
    if (error || duplicate) return;

    seen.add(key);
    const stamp = new Date().toISOString();
    // A meeting names its customer; if that name is already a lead, the
    // meeting belongs to it, exactly as it would if entered by hand.
    const lead = (m.leads || []).find((l) => lower(l.organization) === lower(customer_name));

    records.push({
      id: uid(),
      lead_id: lead?.id,
      date,
      time: time || '10:00',
      customer_name,
      contact_person: cell(r, 'Contact Person'),
      salesperson_id: idByName(m.salespersons as unknown as MasterItem[], cell(r, 'Salesperson')),
      meeting_type: MEETING_TYPE_VALUES.find((t) => t.toLowerCase() === typeText.toLowerCase())
        || (lead ? 'Existing Customer' : 'New Prospect'),
      status: MEETING_STATUS_VALUES.find((s) => s.toLowerCase() === statusText.toLowerCase()) || 'Scheduled',
      location: cell(r, 'Location') || undefined,
      purpose: cell(r, 'Purpose') || undefined,
      outcome: cell(r, 'Outcome') || undefined,
      notes: cell(r, 'Notes') || undefined,
      created_at: stamp,
      updated_at: stamp,
    });
  });

  return {
    columns: [...MEETING_COLUMNS],
    rows,
    records,
    totals: {
      total: rows.length,
      valid: records.length,
      errors: rows.filter((r) => r.error).length,
      duplicates: rows.filter((r) => r.duplicate).length,
    },
  };
}

export function parseProductSheet(data: ArrayBuffer, m: Masters): ParsedSheet<Product> {
  const raw = firstSheet(data);
  const rows: PreviewRow[] = [];
  const records: Product[] = [];

  const verticals = m.verticals || [];
  // A product is the same product if the name is already used in the same
  // vertical. The same name under a different vertical is a different thing.
  const seen = new Set(m.products.map((p) => `${lower(p.name)}|${p.vertical_id}`));

  raw.forEach((r, index) => {
    const cells = PRODUCT_COLUMNS.map((c) => cell(r, c));
    if (!cells.some(Boolean)) return;

    const name = cell(r, 'Product / Service Name') || cell(r, 'Product Name');
    const verticalName = cell(r, 'Vertical');
    const vertical_id = idByName(verticals, verticalName);
    const priceText = cell(r, 'Price');
    const price = num(priceText);

    let error = '';
    if (!name) error = 'Product / Service Name is required';
    else if (!verticalName) error = 'Vertical is required';
    else if (!vertical_id) error = `"${verticalName}" is not a vertical on file`;
    else if (!priceText) error = 'Price is required';
    else if (price <= 0) error = 'Price must be more than zero';

    const key = `${lower(name)}|${vertical_id}`;
    const duplicate = !error && seen.has(key);

    rows.push({ cells, error: error || undefined, duplicate });
    if (error || duplicate) return;

    seen.add(key);
    const stamp = new Date().toISOString();
    records.push({
      id: uid(),
      name,
      vertical_id,
      price,
      unit: cell(r, 'Unit') || undefined,
      hsn_code: cell(r, 'HSN Code') || undefined,
      gst_rate: cell(r, 'GST %') ? num(cell(r, 'GST %')) : undefined,
      dealer_discount_percent: cell(r, 'Dealer Discount %') ? num(cell(r, 'Dealer Discount %')) : undefined,
      discount_percent: cell(r, 'Discount %') ? num(cell(r, 'Discount %')) : undefined,
      description: cell(r, 'Description') || undefined,
      is_active: true,
      sort_order: m.products.length + index + 1,
      created_at: stamp,
      updated_at: stamp,
    });
  });

  return {
    columns: [...PRODUCT_COLUMNS],
    rows,
    records,
    totals: {
      total: rows.length,
      valid: records.length,
      errors: rows.filter((r) => r.error).length,
      duplicates: rows.filter((r) => r.duplicate).length,
    },
  };
}
