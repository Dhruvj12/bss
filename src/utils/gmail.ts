import { useDataStore } from '@/services/dataStore';
import type { Lead } from '@/types';

/**
 * Opens Gmail compose window with pre-filled fields.
 * Note: Gmail's web compose URL cannot pre-attach files (browser security),
 * so attachments are referenced as download links inside the email body,
 * and shown in a companion popup for manual attach.
 */
export function openGmailCompose(params: {
  to?: string;
  cc?: string;
  bcc?: string;
  subject?: string;
  body?: string;
}) {
  const base = 'https://mail.google.com/mail/?view=cm&fs=1';
  const parts: string[] = [base];
  if (params.to) parts.push(`to=${encodeURIComponent(params.to)}`);
  if (params.cc) parts.push(`cc=${encodeURIComponent(params.cc)}`);
  if (params.bcc) parts.push(`bcc=${encodeURIComponent(params.bcc)}`);
  if (params.subject) parts.push(`su=${encodeURIComponent(params.subject)}`);
  if (params.body) parts.push(`body=${encodeURIComponent(params.body)}`);
  window.open(parts.join('&'), '_blank');
}

/** Replace {{Var}} placeholders */
export function replaceTemplateVars(text: string, vars: Record<string, string>): string {
  let result = text;
  Object.entries(vars).forEach(([key, value]) => {
    result = result.replace(new RegExp(key.replace(/[{}]/g, '\\$&'), 'g'), value);
  });
  return result;
}

export function buildLeadVars(lead: Lead): Record<string, string> {
  const store = useDataStore.getState();
  const sp = store.salespersons.find((s) => s.id === lead.salesperson_id);
  const quote = (lead.quotations || [])[0];
  const balance = (lead.purchase_order?.value || 0) -
    (lead.payments || []).reduce((s, p) => s + (p.amount || 0), 0);
  return {
    '{{CustomerName}}': lead.contact_name || 'Sir/Madam',
    '{{Company}}': lead.organization || '',
    '{{Salesperson}}': sp?.name || 'Sales Team',
    '{{QuotationNo}}': quote?.quotation_number || '',
    '{{Date}}': new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    '{{Product}}': lead.product_ids?.length
      ? lead.product_ids.map((pid) => store.products.find((p) => p.id === pid)?.name).filter(Boolean).join(', ')
      : 'our products',
    '{{Amount}}': balance > 0 ? `₹${balance.toLocaleString('en-IN')}` : (quote?.total ? `₹${quote.total.toLocaleString('en-IN')}` : ''),
    '{{Phone}}': lead.contact_phone ? `+91 ${lead.contact_phone}` : '',
    '{{Email}}': lead.contact_email || '',
  };
}

/**
 * Build "Contact Us" block from company settings for email footer.
 */
export function buildContactUsBlock(): string {
  const company = useDataStore.getState().company;
  if (!company) return '';

  const lines: string[] = ['', '───────────────────────────────', 'CONTACT US'];
  if (company.company_name) lines.push(company.company_name);
  const location = [company.city, company.state, company.pincode].filter(Boolean).join(', ');
  if (location) lines.push(location);
  if (company.phone) lines.push(`Phone: +91 ${String(company.phone).replace(/^\+?91/, '').replace(/\D/g, '').slice(0, 10)}`);
  if (company.email) lines.push(`Email: ${company.email}`);
  if (company.website) lines.push(`Web: ${company.website}`);
  if (company.gstin) lines.push(`GSTIN: ${company.gstin}`);
  lines.push('───────────────────────────────');
  return lines.join('\n');
}

/**
 * Build the "Documents" attachment block that appears in email body.
 * If we have URL/file names, we list them so recipient sees what's coming.
 */
export function buildAttachmentBlock(files: Array<{ name: string; url?: string }>): string {
  if (!files || files.length === 0) return '';
  const lines: string[] = ['', '📎 ATTACHED DOCUMENTS'];
  files.forEach((f) => {
    lines.push(f.url ? `• ${f.name} — ${f.url}` : `• ${f.name}`);
  });
  return lines.join('\n');
}

/**
 * Resolve attachments for a given template category by looking up company documents.
 */
export function resolveTemplateAttachments(templateCategory: string): Array<{ name: string; url?: string; category: string }> {
  const store = useDataStore.getState();
  const docs = store.companyDocuments || [];
  // Map template category → document category to attach
  const CATEGORY_MAP: Record<string, string[]> = {
    brochure: ['Brochure', 'Product Catalogue'],
    company_profile: ['Company Profile'],
    intro: ['Company Profile', 'Brochure'],
    proposal: ['Proposal Template', 'Company Profile'],
    quotation: ['Quotation Template', 'Price List'],
    payment: [],
    follow_up: [],
    thank_you: [],
    reminder: [],
  };
  const wantCats = CATEGORY_MAP[templateCategory] || [];
  return docs
    .filter((d: any) => wantCats.includes(d.category))
    .map((d: any) => ({ name: d.name || d.file_name || d.category, url: d.file_url || d.url, category: d.category }));
}

/**
 * Show a friendly popup listing files the user should attach.
 * Because Gmail can't accept pre-attached files, we surface the list.
 */
export function showAttachmentReminder(files: Array<{ name: string; url?: string }>, quoteFile?: string) {
  const all = [...(files || [])];
  if (quoteFile) all.unshift({ name: quoteFile });
  if (all.length === 0) return;

  const list = all.map((f) => `  • ${f.name}${f.url ? ` (${f.url})` : ''}`).join('\n');
  // Non-blocking notice; we use setTimeout so it opens after Gmail tab
  setTimeout(() => {
    // eslint-disable-next-line no-alert
    alert(
      `📎 Please attach the following file(s) in the Gmail compose window:\n\n${list}\n\n` +
      `Note: Browser security prevents CRM apps from auto-attaching files to Gmail. ` +
      `Download each file from Admin → Documents (or your local copy) and drag-and-drop into Gmail.`
    );
  }, 700);
}

/**
 * Send email using a template — pre-fills Gmail compose,
 * records correspondence + activity, resolves attachments from the document library
 * and any lead-level file (e.g. quotation PDF), and reminds user to attach them.
 */
export function sendTemplateEmail(
  lead: Lead,
  templateCategory: string,
  extraAttachments?: Array<{ name: string; url?: string }>,
) {
  const store = useDataStore.getState();
  const { emailTemplates, emailSettings, addActivity, addCorrespondence } = store;

  const template = emailTemplates.find((t) => t.category === templateCategory && t.is_active);
  const vars = buildLeadVars(lead);
  const subject = template
    ? replaceTemplateVars(template.subject, vars)
    : `${templateCategory.replace(/_/g, ' ')} — ${lead.organization}`;

  const baseBody = template
    ? replaceTemplateVars(template.body, vars)
    : `Dear ${lead.contact_name || 'Sir/Madam'},\n\n`;

  const signature = emailSettings.email_signature || '\nBest regards,\nSales Team';
  const contactUs = buildContactUsBlock();

  // Resolve template attachments + extras
  const templateAtt = resolveTemplateAttachments(templateCategory);
  const allAtt = [...templateAtt, ...(extraAttachments || [])];
  const attBlock = buildAttachmentBlock(allAtt);

  const body = `${baseBody}\n${attBlock}\n\n${signature}\n${contactUs}`;

  openGmailCompose({
    to: lead.contact_email || '',
    cc: emailSettings.default_cc || '',
    bcc: emailSettings.default_bcc || '',
    subject,
    body,
  });

  showAttachmentReminder(allAtt);

  addCorrespondence({
    id: crypto.randomUUID?.() || Math.random().toString(36).slice(2),
    lead_id: lead.id,
    type: templateCategory,
    subject,
    recipient: lead.contact_email || '',
    cc: emailSettings.default_cc,
    bcc: emailSettings.default_bcc,
    body,
    attachments: allAtt.map((a) => a.name),
    sent_by: 'Admin User',
    sent_date: new Date().toISOString(),
    status: 'sent',
    template_name: template?.name,
  });

  addActivity({
    id: crypto.randomUUID?.() || Math.random().toString(36).slice(2),
    lead_id: lead.id,
    entity_type: 'lead',
    entity_id: lead.id,
    activity_type: 'email_sent',
    description: `📧 ${template?.name || templateCategory} sent to ${lead.contact_email}${allAtt.length ? ` (${allAtt.length} attachment${allAtt.length > 1 ? 's' : ''})` : ''}`,
    created_by: '',
    created_at: new Date().toISOString(),
  });
}
