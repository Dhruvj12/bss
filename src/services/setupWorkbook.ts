// ═══════════════════════════════════════════════════════════════
// GUIDED SETUP — the "Setup Your Masters" workbook
// ───────────────────────────────────────────────────────────────
// Five sheets, in the order setup actually happens:
//
//     Company Details → Entities → Verticals → Products → Salesperson
//
// Company Details is a question-and-answer sheet: the questions sit in
// column A and the answers go in column B. Every other sheet is a simple
// list with its headings on row 1.
//
// The sheets are joined up with real in-cell dropdowns:
//   • Country offers every country, and defaults to India
//   • State offers only the states of the chosen country
//   • City offers only the cities of the chosen state
//   • A vertical's Entity offers the entities from the Entities sheet
//   • A product's Entity and Vertical offer what was entered before it
//
// Everything else — payment terms, lead sources, resolutions, email
// templates and the rest — is already configured and is managed from the
// Admin panel, so it has no sheet here.
// ═══════════════════════════════════════════════════════════════
import * as XLSX from 'xlsx';
import { uid, downloadBlob } from '@/utils';
import { COUNTRIES, STATES, CITIES } from '@/utils/locationData';
import type { MasterImportPayload } from './dataStore';
import type { Entity, Vertical, Product, Salesperson } from '@/types';

// ─── What the workbook contains, for the Admin screen to describe ───

export interface SheetDef {
  name: string;
  /** Column headings, or the questions asked when the sheet is a Q&A sheet. */
  columns: string[];
  note: string;
}

export const SETUP_SHEETS: SheetDef[] = [
  {
    name: 'Company Details',
    columns: ['Company Name', 'Country', 'State', 'City', 'Pin Code', 'Phone Number', 'Email', 'Website', 'GSTIN'],
    note: 'STEP 1 — the questions are in column A, your answers go in column B. Country, State and City are dropdowns. '
      + 'Phone is 10 digits only (+91 is added for you), and a GSTIN is 15 characters.',
  },
  {
    name: 'Entities',
    columns: ['Entity Name'],
    note: 'STEP 2 — your company is already filled in as the first entity. Add any others below it.',
  },
  {
    name: 'Verticals',
    columns: ['Vertical Name', 'Entity Name', 'Notes'],
    note: 'STEP 3 — pick the entity each vertical belongs to from the dropdown. Notes are optional.',
  },
  {
    name: 'Products',
    columns: ['Product Name', 'Select Entity', 'Select Vertical', 'Price (₹)'],
    note: 'STEP 4 — pick the entity, then the vertical. A product inherits its entity through its vertical.',
  },
  {
    name: 'Salesperson',
    columns: ['Salesperson Name'],
    note: 'STEP 5 — just the names. Roles and access are set in the Admin panel.',
  },
];

/** The nine Company Details questions, in the order they are asked. */
const COMPANY_QUESTIONS = [
  'Company Name', 'Country', 'State', 'City', 'Pin Code',
  'Phone Number', 'Email', 'Website', 'GSTIN',
] as const;

const CLOSING_NOTE = 'Everything else — payment terms, lead sources, resolutions, email templates — is already set up for you and can be changed any time in the Admin panel.';

// How far down each sheet the dropdowns reach.
const ENTITY_ROWS = 200;
const VERTICAL_ROWS = 500;
const PRODUCT_ROWS = 1000;

/** Excel defined names cannot contain spaces. */
const nameFor = (value: string) => value.replace(/[^A-Za-z0-9]/g, '_');

/**
 * ExcelJS applies a validation to a whole range through `worksheet
 * .dataValidations`, but does not declare it on its Worksheet type. Setting
 * one cell at a time is the typed alternative and writes out overlapping
 * ranges, which Excel objects to — so reach for the range API deliberately.
 */
type ValidationHost = { dataValidations: { add(range: string, rule: unknown): void } };
const rangeValidations = (ws: unknown) => (ws as ValidationHost).dataValidations;

const colLetter = (i: number) => {
  let n = i + 1, s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

// ─── Workbook generation ─────────────────────────────────────

/**
 * Build the setup workbook and return it as a buffer.
 *
 * ExcelJS is loaded on demand because it is only needed the moment
 * someone asks for the file.
 */
export async function buildSetupWorkbook(prefill: { companyName?: string } = {}): Promise<ArrayBuffer> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.created = new Date();
  // The Entities sheet carries the company name down from sheet 1 as a
  // formula, and the entity dropdowns read that cell. Excel must therefore
  // calculate the moment the file opens, or the dropdowns would offer a
  // blank where the company should be.
  wb.calcProperties.fullCalcOnLoad = true;

  const knownCompany = (prefill.companyName || '').trim();

  const headerStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FF1F2937' } },
  };
  const questionStyle = { font: { bold: true } };
  const noteStyle = { font: { italic: true, size: 9, color: { argb: 'FF6B7280' } } };

  // ── Sheet 1 — Company Details (questions in A, answers in B) ──
  const company = wb.addWorksheet('Company Details');
  company.columns = [{ width: 22 }, { width: 40 }, { width: 4 }, { width: 70 }];

  COMPANY_QUESTIONS.forEach((q, i) => {
    const row = i + 1;
    company.getCell(`A${row}`).value = q;
    Object.assign(company.getCell(`A${row}`), questionStyle);
  });
  if (knownCompany) company.getCell('B1').value = knownCompany;
  company.getCell('B2').value = 'India';   // the default, changeable from the dropdown

  company.getCell('D1').value = 'Answer each question in column B.';
  Object.assign(company.getCell('D1'), noteStyle);
  company.getCell('D2').value = CLOSING_NOTE;
  Object.assign(company.getCell('D2'), noteStyle);
  company.getCell('D2').alignment = { wrapText: true, vertical: 'top' };

  // Country → State → City, each narrowing the next.
  company.getCell('B2').dataValidation = {
    type: 'list', allowBlank: false, formulae: ['=Countries'],
    showErrorMessage: false,
    promptTitle: 'Country', prompt: 'Pick a country. India is selected by default.', showInputMessage: true,
  };
  company.getCell('B3').dataValidation = {
    type: 'list', allowBlank: true,
    // The country's name, with spaces swapped for underscores, is the name of
    // the list holding its states.
    formulae: ['=INDIRECT(SUBSTITUTE($B$2," ","_"))'],
    showErrorMessage: false,
    promptTitle: 'State', prompt: 'Only the states of the country above are offered.', showInputMessage: true,
  };
  company.getCell('B4').dataValidation = {
    type: 'list', allowBlank: true,
    formulae: ['=INDIRECT(SUBSTITUTE($B$3," ","_"))'],
    showErrorMessage: false,
    promptTitle: 'City', prompt: 'Only the cities of the state above are offered.', showInputMessage: true,
  };

  // Pin code — six digits.
  company.getCell('B5').dataValidation = {
    type: 'custom', allowBlank: true,
    formulae: ['=OR(ISBLANK($B$5),LEN($B$5)=6)'],
    showErrorMessage: true, errorStyle: 'stop',
    errorTitle: 'Pin code', error: 'A pin code is 6 digits.',
  };

  // Phone — exactly ten digits, nothing else.
  company.getCell('B6').dataValidation = {
    type: 'custom', allowBlank: true,
    formulae: ['=OR(ISBLANK($B$6),AND(LEN($B$6)=10,ISNUMBER($B$6*1)))'],
    showErrorMessage: true, errorStyle: 'stop',
    errorTitle: 'Phone number', error: 'Enter a 10-digit phone number, digits only — no spaces, +91 or dashes.',
    promptTitle: 'Phone number', prompt: '10 digits, digits only. +91 is added by the application.', showInputMessage: true,
  };
  company.getCell('B6').numFmt = '0';

  // Email — must have one @ and a dot after it.
  company.getCell('B7').dataValidation = {
    type: 'custom', allowBlank: true,
    formulae: ['=OR(ISBLANK($B$7),AND(LEN($B$7)-LEN(SUBSTITUTE($B$7,"@",""))=1,ISNUMBER(SEARCH(".",$B$7,SEARCH("@",$B$7)))))'],
    showErrorMessage: true, errorStyle: 'stop',
    errorTitle: 'Email', error: 'That does not look like an email address — for example name@company.com',
  };

  // GSTIN — fifteen characters. Excel checks the length here; the import
  // checks the shape, so a typo is caught in whichever direction it arrives.
  company.getCell('B9').dataValidation = {
    type: 'custom', allowBlank: true,
    formulae: ['=OR(ISBLANK($B$9),LEN($B$9)=15)'],
    showErrorMessage: true, errorStyle: 'stop',
    errorTitle: 'GSTIN', error: 'A GSTIN is exactly 15 characters — for example 22AAAAA0000A1Z5.',
    promptTitle: 'GSTIN', prompt: '15 characters. Leave blank if you do not have one yet.', showInputMessage: true,
  };

  // ── Sheet 2 — Entities ──
  const entities = wb.addWorksheet('Entities');
  entities.columns = [{ width: 34 }, { width: 4 }, { width: 62 }];
  entities.getCell('A1').value = 'Entity Name';
  Object.assign(entities.getCell('A1'), headerStyle);
  // The company itself is an entity, so it is filled in for them — and because
  // the entity dropdowns on the next two sheets read this column, whatever is
  // here is what they offer. When the app already knows the company name it is
  // written as plain text, which needs no calculation at all; otherwise the
  // formula carries it down from sheet 1 as soon as it is typed.
  entities.getCell('A2').value = knownCompany
    ? knownCompany
    : { formula: `IF('Company Details'!B1="","",'Company Details'!B1)`, result: '' } as any;
  entities.getCell('C1').value = 'Your company is filled in from sheet 1, and is offered in the entity dropdowns. Add any further entities below it.';
  Object.assign(entities.getCell('C1'), noteStyle);

  // ── Sheet 3 — Verticals ──
  const verticals = wb.addWorksheet('Verticals');
  verticals.columns = [{ width: 30 }, { width: 30 }, { width: 40 }, { width: 4 }, { width: 56 }];
  ['Vertical Name', 'Entity Name', 'Notes'].forEach((h, i) => {
    const cell = verticals.getCell(`${colLetter(i)}1`);
    cell.value = h;
    Object.assign(cell, headerStyle);
  });
  verticals.getCell('E1').value = 'Entity Name is a dropdown of the entities from sheet 2. Notes are optional.';
  Object.assign(verticals.getCell('E1'), noteStyle);
  // One validation for the whole column, not one per cell — per-cell
  // validations get written out as overlapping ranges, which Excel dislikes.
  rangeValidations(verticals).add(`B2:B${VERTICAL_ROWS}`, {
    type: 'list', allowBlank: true,
    formulae: [`=Entities!$A$2:$A$${ENTITY_ROWS}`],
    showErrorMessage: false,
  });

  // ── Sheet 4 — Products ──
  const products = wb.addWorksheet('Products');
  products.columns = [{ width: 34 }, { width: 26 }, { width: 26 }, { width: 14 }, { width: 4 }, { width: 56 }];
  ['Product Name', 'Select Entity', 'Select Vertical', 'Price (₹)'].forEach((h, i) => {
    const cell = products.getCell(`${colLetter(i)}1`);
    cell.value = h;
    Object.assign(cell, headerStyle);
  });
  products.getCell('F1').value = 'Pick the entity, then the vertical. The price is in rupees.';
  Object.assign(products.getCell('F1'), noteStyle);
  rangeValidations(products).add(`B2:B${PRODUCT_ROWS}`, {
    type: 'list', allowBlank: true,
    formulae: [`=Entities!$A$2:$A$${ENTITY_ROWS}`],
    showErrorMessage: false,
  });
  rangeValidations(products).add(`C2:C${PRODUCT_ROWS}`, {
    type: 'list', allowBlank: true,
    formulae: [`=Verticals!$A$2:$A$${VERTICAL_ROWS}`],
    showErrorMessage: false,
  });
  products.getColumn(4).numFmt = '#,##0';

  // ── Sheet 5 — Salesperson ──
  const sales = wb.addWorksheet('Salesperson');
  sales.columns = [{ width: 34 }, { width: 4 }, { width: 62 }];
  sales.getCell('A1').value = 'Salesperson Name';
  Object.assign(sales.getCell('A1'), headerStyle);
  sales.getCell('C1').value = `Names only. ${CLOSING_NOTE}`;
  Object.assign(sales.getCell('C1'), noteStyle);

  // ── Hidden sheet — the source lists behind the location dropdowns ──
  const lists = wb.addWorksheet('Lists', { state: 'veryHidden' });
  let col = 0;

  const writeList = (heading: string, values: string[], definedName: string) => {
    const letter = colLetter(col);
    lists.getCell(`${letter}1`).value = heading;
    values.forEach((v, i) => { lists.getCell(`${letter}${i + 2}`).value = v; });
    if (values.length) {
      wb.definedNames.add(`Lists!$${letter}$2:$${letter}$${values.length + 1}`, definedName);
    }
    col += 1;
  };

  writeList('Countries', COUNTRIES, 'Countries');
  // A country's states, then each state's cities. Every list is named after
  // its parent so INDIRECT can find it from the cell above.
  COUNTRIES.forEach((country) => {
    const states = STATES[country];
    if (states?.length) writeList(country, states, nameFor(country));
  });
  Object.entries(CITIES).forEach(([state, cities]) => {
    if (cities?.length) writeList(state, cities, nameFor(state));
  });

  return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}

/** Build the workbook and hand it to the browser as a download. */
export async function downloadSetupWorkbook(prefill: { companyName?: string } = {}): Promise<void> {
  const buf = await buildSetupWorkbook(prefill);
  downloadBlob(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'BSS-Setup-Your-Masters.xlsx',
  );
}

// ─── Parsing ─────────────────────────────────────────────────

export interface SheetResult {
  sheet: string;
  found: boolean;
  rows: number;
  errors: string[];
}

export interface ParsedWorkbook {
  payload: MasterImportPayload;
  results: SheetResult[];
  totalRows: number;
  totalErrors: number;
}

const stamp = () => new Date().toISOString();
const norm = (v: unknown) => String(v ?? '').trim();
const key = (v: unknown) => norm(v).toLowerCase();
const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/** Read a sheet as an array of {heading: value} objects. */
function readSheet(wb: XLSX.WorkBook, name: string): Record<string, unknown>[] {
  const ws = wb.Sheets[name];
  if (!ws) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
}

/** Pull the first non-empty value among several possible column names. */
function col(row: Record<string, unknown>, ...names: string[]): string {
  for (const n of names) {
    const hit = Object.keys(row).find((k) => k.trim().toLowerCase() === n.toLowerCase());
    if (hit && norm(row[hit])) return norm(row[hit]);
  }
  return '';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Two state digits, a PAN, an entity digit, a fixed Z, and a checksum. */
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;

/**
 * Read the whole workbook. Nothing is written to the store here — the caller
 * previews the result first and applies it explicitly.
 */
export function parseSetupWorkbook(
  data: ArrayBuffer,
  existing: { entities: Entity[]; verticals: Vertical[] },
): ParsedWorkbook {
  const wb = XLSX.read(data, { type: 'array' });
  const payload: MasterImportPayload = {};
  const results: SheetResult[] = [];

  // ── Sheet 1 — Company Details, read as question/answer pairs ──
  const companyErrors: string[] = [];
  let companyRows = 0;
  const companySheet = wb.Sheets['Company Details'];
  if (companySheet) {
    const grid = XLSX.utils.sheet_to_json<unknown[]>(companySheet, { header: 1, defval: '' });
    const answers = new Map<string, string>();
    grid.forEach((row) => {
      const question = key(row?.[0]);
      const answer = norm(row?.[1]);
      if (question) answers.set(question, answer);
    });

    const ask = (question: string) => answers.get(question.toLowerCase()) || '';
    const name = ask('Company Name');
    const phone = ask('Phone Number').replace(/\D/g, '');
    const email = ask('Email');

    if (ask('Phone Number') && phone.length !== 10) {
      companyErrors.push(`phone number "${ask('Phone Number')}" is not 10 digits — left blank`);
    }
    if (email && !EMAIL_RE.test(email)) {
      companyErrors.push(`"${email}" is not a valid email address — left blank`);
    }

    // A GSTIN is a fixed fifteen characters. Anything else is a typo, and a
    // wrong tax number on a quotation is worse than a missing one.
    const gstinRaw = ask('GSTIN').toUpperCase().replace(/[^0-9A-Z]/g, '');
    const gstinOk = !gstinRaw || GSTIN_RE.test(gstinRaw);
    if (gstinRaw && !gstinOk) {
      companyErrors.push(`GSTIN "${ask('GSTIN')}" is not a valid 15-character GSTIN — left blank`);
    }

    if (name) {
      const cityState = [ask('City'), ask('State'), ask('Country')].filter(Boolean).join(', ');
      payload.company = {
        company_name: name,
        country: ask('Country') || 'India',
        state: ask('State'),
        city: ask('City'),
        address: cityState,
        pincode: ask('Pin Code'),
        phone: phone.length === 10 ? phone : '',
        email: email && EMAIL_RE.test(email) ? email : '',
        website: ask('Website'),
        gstin: gstinOk ? gstinRaw : '',
        is_configured: true,
      };
      companyRows = 1;
    } else {
      companyErrors.push('Company Name is blank — nothing to import from this sheet');
    }
  }
  results.push({ sheet: 'Company Details', found: !!companySheet, rows: companyRows, errors: companyErrors });

  // ── Sheet 2 — Entities ──
  // The company itself is an entity, so it counts towards the known set even
  // when the sheet's first row is a formula Excel has not yet calculated.
  const entityErrors: string[] = [];
  const importedEntities: Entity[] = [];
  const entityByName = new Map<string, string>(
    existing.entities.map((e) => [key(e.name), e.id]),
  );
  if (payload.company?.company_name) {
    const k = key(payload.company.company_name);
    if (!entityByName.has(k)) {
      const id = uid();
      importedEntities.push({
        id, name: payload.company.company_name, is_active: true,
        sort_order: 0, created_at: stamp(), updated_at: stamp(),
      });
      entityByName.set(k, id);
    }
  }
  readSheet(wb, 'Entities').forEach((r, i) => {
    const name = col(r, 'Entity Name', 'Entity');
    if (!name) return;
    if (entityByName.has(key(name))) return;   // already known, including the company
    const id = uid();
    importedEntities.push({
      id, name, is_active: true, sort_order: importedEntities.length,
      created_at: stamp(), updated_at: stamp(),
    });
    entityByName.set(key(name), id);
    void i;
  });
  if (importedEntities.length) payload.entities = importedEntities;
  results.push({ sheet: 'Entities', found: !!wb.Sheets['Entities'], rows: importedEntities.length, errors: entityErrors });

  // ── Sheet 3 — Verticals ──
  const verticalErrors: string[] = [];
  const importedVerticals: Vertical[] = [];
  // A vertical is identified by its name *within its entity*, so two entities
  // can each have a "Consulting" vertical without colliding.
  const verticalKey = (verticalName: string, entityId: string) => `${entityId}|${key(verticalName)}`;
  const verticalByKey = new Map<string, string>(
    existing.verticals.map((v) => [verticalKey(v.name, v.entity_id), v.id]),
  );
  readSheet(wb, 'Verticals').forEach((r, i) => {
    const name = col(r, 'Vertical Name', 'Vertical');
    if (!name) return;
    const entityName = col(r, 'Entity Name', 'Entity', 'Select Entity');
    if (!entityName) {
      verticalErrors.push(`Row ${i + 2}: vertical "${name}" names no entity — skipped`);
      return;
    }
    const entityId = entityByName.get(key(entityName));
    if (!entityId) {
      verticalErrors.push(`Row ${i + 2}: vertical "${name}" refers to unknown entity "${entityName}" — skipped`);
      return;
    }
    if (verticalByKey.has(verticalKey(name, entityId))) return;
    const id = uid();
    importedVerticals.push({
      id, name, entity_id: entityId, description: col(r, 'Notes', 'Description'),
      is_active: true, sort_order: importedVerticals.length,
      created_at: stamp(), updated_at: stamp(),
    });
    verticalByKey.set(verticalKey(name, entityId), id);
  });
  if (importedVerticals.length) payload.verticals = importedVerticals;
  results.push({ sheet: 'Verticals', found: !!wb.Sheets['Verticals'], rows: importedVerticals.length, errors: verticalErrors });

  // ── Sheet 4 — Products ──
  const productErrors: string[] = [];
  const importedProducts: Product[] = [];
  readSheet(wb, 'Products').forEach((r, i) => {
    const name = col(r, 'Product Name', 'Product');
    if (!name) return;
    const entityName = col(r, 'Select Entity', 'Entity Name', 'Entity');
    const verticalName = col(r, 'Select Vertical', 'Vertical Name', 'Vertical');
    if (!verticalName) {
      productErrors.push(`Row ${i + 2}: product "${name}" names no vertical — skipped`);
      return;
    }
    const entityId = entityName ? entityByName.get(key(entityName)) : undefined;
    if (entityName && !entityId) {
      productErrors.push(`Row ${i + 2}: product "${name}" refers to unknown entity "${entityName}" — skipped`);
      return;
    }
    // With an entity given, the vertical is resolved inside it; without one,
    // the vertical name has to be unique on its own.
    let verticalId: string | undefined;
    if (entityId) {
      verticalId = verticalByKey.get(verticalKey(verticalName, entityId));
      if (!verticalId) {
        productErrors.push(`Row ${i + 2}: "${entityName}" has no vertical called "${verticalName}" — skipped`);
        return;
      }
    } else {
      const matches = [...verticalByKey.entries()].filter(([k]) => k.endsWith(`|${key(verticalName)}`));
      if (matches.length === 0) {
        productErrors.push(`Row ${i + 2}: product "${name}" refers to unknown vertical "${verticalName}" — skipped`);
        return;
      }
      if (matches.length > 1) {
        productErrors.push(`Row ${i + 2}: "${verticalName}" exists under more than one entity — fill in Select Entity — skipped`);
        return;
      }
      verticalId = matches[0][1];
    }
    importedProducts.push({
      id: uid(), name, vertical_id: verticalId,
      price: num(col(r, 'Price (₹)', 'Price')),
      description: '',
      is_active: true, sort_order: importedProducts.length,
      created_at: stamp(), updated_at: stamp(),
    });
  });
  if (importedProducts.length) payload.products = importedProducts;
  results.push({ sheet: 'Products', found: !!wb.Sheets['Products'], rows: importedProducts.length, errors: productErrors });

  // ── Sheet 5 — Salesperson ──
  const salespersons: Salesperson[] = [];
  readSheet(wb, 'Salesperson').forEach((r) => {
    const name = col(r, 'Salesperson Name', 'Salesperson', 'Name');
    if (!name) return;
    salespersons.push({
      id: uid(), name, email: '', role: 'Sales Executive',
      is_active: true, created_at: stamp(),
    });
  });
  if (salespersons.length) payload.salespersons = salespersons;
  results.push({ sheet: 'Salesperson', found: !!wb.Sheets['Salesperson'], rows: salespersons.length, errors: [] });

  return {
    payload,
    results,
    totalRows: results.reduce((s, r) => s + r.rows, 0),
    totalErrors: results.reduce((s, r) => s + r.errors.length, 0),
  };
}
