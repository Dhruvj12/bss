import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate, uid } from '@/utils';
import { openGmailCompose, replaceTemplateVars } from '@/utils/gmail';
import { Mail, Send, FileText, Briefcase, ChevronDown, ChevronUp, Paperclip, CheckCheck, Check } from 'lucide-react';
import type { Lead } from '@/types';

interface Props { lead: Lead; }

/**
 * The emails that are not about a document.
 *
 * Everything else on this row comes from Admin → Company Documents, so adding
 * a kind of document there puts its button here without anyone editing code.
 */
const STANDING_EMAILS = [
  { label: 'Quotation', category: 'quotation', icon: FileText },
  { label: 'Follow Up', category: 'follow_up', icon: Mail },
  { label: 'Payment Reminder', category: 'payment', icon: Mail },
  { label: 'Thank You', category: 'thank_you', icon: Mail },
];

export function CorrespondenceTab({ lead }: Props) {
  const {
    activities, correspondence, emailTemplates, emailSettings, company,
    documentSlots, companyDocuments, addActivity, addCorrespondence,
  } = useDataStore();

  /* One button per document type, then the standing emails. A type whose
     button has been switched off in Admin simply is not offered. */
  const quickEmails = [
    ...(documentSlots || [])
      .filter((d) => d.in_correspondence)
      .map((d) => ({ label: d.label, category: d.key, icon: Briefcase })),
    ...STANDING_EMAILS,
  ];
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const vars: Record<string, string> = {
    '{{CustomerName}}': lead.contact_name, '{{Company}}': lead.organization, '{{Salesperson}}': 'Sales Team',
    '{{QuotationNo}}': (lead.quotations || [])[0]?.quotation_number || '', '{{Date}}': new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    '{{Product}}': 'our products', '{{Amount}}': lead.purchase_order ? fmtCur((lead.purchase_order.value || 0) - (lead.payments || []).reduce((s, p) => s + p.amount, 0)) : '',
    '{{Phone}}': lead.contact_phone || '', '{{Email}}': lead.contact_email || '',
  };

  /** The public link filed against a document type, if one has been given. */
  const linkFor = (category: string) => {
    const doc = (companyDocuments || []).find((d: any) => (d.category || d.name) === category);
    return doc?.file_url || '';
  };

  function sendWithTemplate(category: string) {
    const template = emailTemplates.find((t) => t.category === category && t.is_active);
    const link = linkFor(category);
    vars['{{DocumentLink}}'] = link || '(no link has been added for this document yet)';
    const subject = template ? replaceTemplateVars(template.subject, vars) : `${category.replace(/_/g, ' ')} — ${lead.organization}`;
    const body = template ? replaceTemplateVars(template.body, vars) : '';
    // Falls back to the configured company name rather than a fixed brand.
    const signature = emailSettings.email_signature
      || `\nBest regards,\n${company?.company_name || ''}`.trimEnd();
    openGmailCompose({ to: lead.contact_email || '', cc: emailSettings.default_cc || '', bcc: emailSettings.default_bcc || '', subject, body: body + '\n\n' + signature });

    // Find related quote
    const relatedQuote = category === 'quotation' ? (lead.quotations || [])[0]?.quotation_number : undefined;
    addCorrespondence({ id: uid(), lead_id: lead.id, type: category, subject, recipient: lead.contact_email || '', cc: emailSettings.default_cc, bcc: emailSettings.default_bcc, body, attachments: link ? [link] : [], sent_by: 'Admin User', sent_date: new Date().toISOString(), status: 'sent', delivery_status: 'delivered', read_status: 'unknown', template_name: template?.name, related_quote: relatedQuote });
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'email_sent', description: `📧 ${template?.name || category} sent to ${lead.contact_email}`, created_by: '', created_at: new Date().toISOString() });
  }

  const leadCorr = (correspondence || []).filter((c) => c.lead_id === lead.id).sort((a, b) => b.sent_date.localeCompare(a.sent_date));

  return (
    <div>
      <div className="mb-3">
        <h4 className="text-xs font-bold mb-1.5">Quick Send</h4>
        <div className="flex gap-1 flex-wrap">
          {quickEmails.map(({ label, category, icon: Icon }) => (
            <button key={category} onClick={() => sendWithTemplate(category)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold border border-border hover:border-bss-red/40 hover:bg-red-50/30 dark:hover:bg-red-950/10 transition">
              <Icon className="w-3 h-3" /> {label}
            </button>
          ))}
        </div>
      </div>

      <h4 className="text-xs font-bold mb-1.5">History ({leadCorr.length})</h4>
      {leadCorr.length === 0 && <div className="text-center py-6 text-xs text-muted-foreground border border-dashed border-border rounded-lg">No Correspondence Yet</div>}
      {leadCorr.map((c: any) => (
        <div key={c.id} className="card-quiet p-2.5 mb-1.5">
          <div className="flex items-start justify-between cursor-pointer" onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}>
            <div className="flex items-start gap-2 flex-1 min-w-0">
              <Mail className="w-3.5 h-3.5 text-blue-500 flex-shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold truncate">{c.subject}</div>
                <div className="text-[10px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                  <span>To: {c.recipient}</span>
                  <span>· {fmtDate(c.sent_date)}</span>
                  {c.template_name && <span className="px-1 py-0.5 rounded bg-muted text-[8px] font-semibold">{c.template_name}</span>}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
              {/* Attachment count */}
              {(c.attachments || []).length > 0 && (
                <span className="flex items-center gap-0.5 text-[9px] text-muted-foreground"><Paperclip className="w-2.5 h-2.5" />{c.attachments.length}</span>
              )}
              {/* Delivery status */}
              {c.delivery_status === 'delivered' ? (
                <span title="Delivered" className="inline-flex"><CheckCheck className="w-3 h-3 text-blue-500" /></span>
              ) : c.delivery_status === 'read' ? (
                <span title="Read" className="inline-flex"><CheckCheck className="w-3 h-3 text-green-500" /></span>
              ) : (
                <span title="Sent" className="inline-flex"><Check className="w-3 h-3 text-foreground" /></span>
              )}
              {/* Related quote */}
              {c.related_quote && <span className="text-[8px] font-mono text-purple-600 bg-purple-50 dark:bg-purple-950/20 px-1 py-0.5 rounded">{c.related_quote}</span>}
              {expandedId === c.id ? <ChevronUp className="w-3 h-3 text-muted-foreground" /> : <ChevronDown className="w-3 h-3 text-muted-foreground" />}
            </div>
          </div>
          {expandedId === c.id && (
            <div className="mt-2 pt-2 border-t border-border/50">
              {c.body && <div className="text-[11px] whitespace-pre-wrap text-muted-foreground leading-relaxed mb-2">{c.body}</div>}
              {(c.attachments || []).length > 0 && (
                <div className="flex gap-1 flex-wrap">{c.attachments.map((a: string, i: number) => (
                  <span key={i} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-muted text-[9px] font-semibold"><FileText className="w-2.5 h-2.5" />{a}</span>
                ))}</div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
