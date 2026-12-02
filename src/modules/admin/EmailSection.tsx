import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import { Save, Mail, Plus, X, FileText, Eye, Edit3, Check, ToggleLeft, ToggleRight } from 'lucide-react';
import type { EmailTemplate } from '@/types';
import { Req } from '@/components/shared/Req';
import { Select } from '@/components/shared/Select';
import { EmailInput } from '@/components/shared/PhoneEmailInputs';

const TEMPLATE_CATEGORIES = ['intro', 'brochure', 'company_profile', 'proposal', 'quotation', 'follow_up', 'reminder', 'payment', 'thank_you'];
const VARIABLES = ['{{CustomerName}}', '{{Company}}', '{{Salesperson}}', '{{QuotationNo}}', '{{Amount}}', '{{Date}}', '{{Product}}', '{{Phone}}', '{{Email}}'];

export function EmailSection() {
  const { emailSettings, updateEmailSettings, emailTemplates, addEmailTemplate, removeEmailTemplate, updateEmailTemplate } = useDataStore();
  const [form, setForm] = useState({ from_email: emailSettings.from_email || '', from_name: emailSettings.from_name || '', default_cc: emailSettings.default_cc || '', default_bcc: emailSettings.default_bcc || '', email_signature: emailSettings.email_signature || '' });
  const [saved, setSaved] = useState(false);
  const [showTemplate, setShowTemplate] = useState(false);
  const [tForm, setTForm] = useState({ name: '', subject: '', body: '', category: 'intro' });
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', subject: '', body: '', category: '' });

  function handleSave() {
    updateEmailSettings({ ...form, smtp_host: '', smtp_port: 587, smtp_user: '', smtp_password: '', is_configured: true });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function addTemplate() {
    if (!tForm.name || !tForm.subject) return;
    addEmailTemplate({ id: uid(), name: tForm.name, subject: tForm.subject, body: tForm.body, category: tForm.category, variables: VARIABLES.filter((v) => tForm.body.includes(v) || tForm.subject.includes(v)), is_active: true, created_by: '', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    setShowTemplate(false);
    setTForm({ name: '', subject: '', body: '', category: 'intro' });
  }

  function startEdit(t: EmailTemplate) {
    setEditId(t.id);
    setEditForm({ name: t.name, subject: t.subject, body: t.body, category: t.category });
  }

  function saveEdit() {
    if (!editId) return;
    updateEmailTemplate(editId, { ...editForm, variables: VARIABLES.filter((v) => editForm.body.includes(v) || editForm.subject.includes(v)), updated_at: new Date().toISOString() });
    setEditId(null);
  }

  function duplicateTemplate(t: EmailTemplate) {
    addEmailTemplate({ ...t, id: uid(), name: `${t.name} (Copy)`, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  }

  function toggleActive(id: string, active: boolean) {
    updateEmailTemplate(id, { is_active: active });
  }

  function setDefault(id: string) {
    const t = emailTemplates.find((x) => x.id === id);
    if (!t) return;
    // Unset other defaults in same category
    emailTemplates.filter((x) => x.category === t.category && x.id !== id).forEach((x) => updateEmailTemplate(x.id, {}));
  }

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));
  const inp = "w-full px-2.5 py-2 rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-2 focus:ring-bss-red/20";
  const lbl = "block text-[11px] font-semibold text-foreground mb-1";

  const previewTemplate = previewId ? emailTemplates.find((t) => t.id === previewId) : null;
  const editTemplate = editId ? emailTemplates.find((t) => t.id === editId) : null;

  return (
    <div className="space-y-6">
      {/* Email Settings - simplified */}
      <div className="card-bold p-6">
        <div className="flex items-center gap-2 mb-4"><Mail className="w-4 h-4 text-bss-red" /><h3 className="text-sm font-bold">Email Settings</h3></div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <div><label className={lbl}>From Email</label><EmailInput value={form.from_email} onChange={(v) => set('from_email', v)} placeholder="sales@company.com" required /></div>
          <div><label className={lbl}>From Name</label><input value={form.from_name} onChange={(e) => set('from_name', e.target.value)} className={inp} placeholder="Your Company Name" /></div>
          <div><label className={lbl}>Default CC</label><input value={form.default_cc} onChange={(e) => set('default_cc', e.target.value)} className={inp} /></div>
          <div><label className={lbl}>Default BCC</label><input value={form.default_bcc} onChange={(e) => set('default_bcc', e.target.value)} className={inp} /></div>
          <div className="col-span-2"><label className={lbl}>Email Signature</label><textarea value={form.email_signature} onChange={(e) => set('email_signature', e.target.value)} rows={3} className={`${inp} resize-y`} placeholder="Best Regards,&#10;Your Company Name" /></div>
        </div>
        <div className="flex items-center gap-3 mt-4">
          <button onClick={handleSave} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 transition"><Save className="w-3.5 h-3.5" /> Save</button>
          {saved && <span className="text-xs text-green-600 font-semibold">✓ Saved</span>}
        </div>
      </div>

      {/* Email Templates */}
      <div className="card-bold p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2"><FileText className="w-4 h-4 text-bss-red" /><h3 className="text-sm font-bold">Email Templates ({emailTemplates.length})</h3></div>
          <button onClick={() => setShowTemplate(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700 transition"><Plus className="w-3.5 h-3.5" /> New Template</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {emailTemplates.map((t) => (
            <div key={t.id} className={`border rounded-lg p-3 transition ${t.is_active ? 'border-border hover:border-gray-400 dark:hover:border-gray-600' : 'border-border opacity-50'}`}>
              <div className="flex justify-between items-start mb-1">
                <div><div className="text-xs font-bold">{t.name}</div><div className="text-[10px] text-muted-foreground capitalize mt-0.5">{t.category.replace(/_/g, ' ')}</div></div>
              </div>
              <div className="text-[11px] mt-1 text-muted-foreground"><strong className="text-foreground">Subject:</strong> {t.subject}</div>
              <div className="text-[10px] text-muted-foreground mt-1 line-clamp-2">{t.body}</div>
              {/* Actions */}
              <div className="flex gap-1 mt-2 pt-2 border-t border-border/50 flex-wrap">
                <button onClick={() => startEdit(t)} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/20 transition"><Edit3 className="w-2.5 h-2.5" /> Edit</button>
                <button onClick={() => setPreviewId(t.id)} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/20 transition"><Eye className="w-2.5 h-2.5" /> Preview</button>
                <button onClick={() => duplicateTemplate(t)} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/20 transition"><Plus className="w-2.5 h-2.5" /> Duplicate</button>
                <button onClick={() => toggleActive(t.id, !t.is_active)} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-muted-foreground hover:bg-muted transition">
                  {t.is_active ? <><ToggleRight className="w-2.5 h-2.5 text-green-500" /> Active</> : <><ToggleLeft className="w-2.5 h-2.5" /> Inactive</>}
                </button>
                <button onClick={() => removeEmailTemplate(t.id)} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold text-bss-red hover:bg-red-50 dark:hover:bg-red-950/20 transition"><X className="w-2.5 h-2.5" /> Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setPreviewId(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(560px,95%)] max-h-[80vh] overflow-auto shadow-2xl p-5">
            <div className="flex justify-between items-center mb-3"><h3 className="text-sm font-bold">Preview: {previewTemplate.name}</h3><button onClick={() => setPreviewId(null)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button></div>
            <div className="border border-border rounded-lg p-4 bg-muted/10">
              <div className="text-xs mb-3"><strong>Subject:</strong> {previewTemplate.subject}</div>
              <div className="text-xs whitespace-pre-wrap leading-relaxed">{previewTemplate.body}</div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editId && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setEditId(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(560px,95%)] max-h-[88vh] overflow-auto shadow-2xl p-5">
            <h3 className="text-sm font-bold mb-3">Edit Template</h3>
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <div><label className={lbl}>Name</label><input value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} className={inp} /></div>
                <div><label className={lbl}>Category</label><Select value={editForm.category} onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))} className={inp}>{TEMPLATE_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}</option>)}</Select></div>
              </div>
              <div><label className={lbl}>Subject</label><input value={editForm.subject} onChange={(e) => setEditForm((p) => ({ ...p, subject: e.target.value }))} className={inp} /></div>
              <div><label className={lbl}>Body</label><textarea value={editForm.body} onChange={(e) => setEditForm((p) => ({ ...p, body: e.target.value }))} rows={10} className={`${inp} resize-y`} /></div>
              <div className="bg-blue-50 dark:bg-blue-950/20 rounded-lg p-2"><div className="text-[10px] font-semibold text-blue-600 mb-1">Variables:</div><div className="flex gap-1 flex-wrap">{VARIABLES.map((v) => (<button key={v} onClick={() => setEditForm((p) => ({ ...p, body: p.body + v }))} className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-card border border-blue-200 dark:border-blue-800 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900 transition">{v}</button>))}</div></div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setEditId(null)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button onClick={saveEdit} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700">Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {/* New Template Modal */}
      {showTemplate && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setShowTemplate(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(560px,95%)] max-h-[88vh] overflow-auto shadow-2xl p-5">
            <h3 className="text-sm font-bold mb-3">Create Email Template</h3>
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <div><label className={lbl}>Name <Req /></label><input value={tForm.name} onChange={(e) => setTForm((p) => ({ ...p, name: e.target.value }))} className={inp} placeholder="e.g. Intro Mail" /></div>
                <div><label className={lbl}>Category</label><Select value={tForm.category} onChange={(e) => setTForm((p) => ({ ...p, category: e.target.value }))} className={inp}>{TEMPLATE_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}</option>)}</Select></div>
              </div>
              <div><label className={lbl}>Subject <Req /></label><input value={tForm.subject} onChange={(e) => setTForm((p) => ({ ...p, subject: e.target.value }))} className={inp} /></div>
              <div><label className={lbl}>Body</label><textarea value={tForm.body} onChange={(e) => setTForm((p) => ({ ...p, body: e.target.value }))} rows={8} className={`${inp} resize-y`} /></div>
              <div className="bg-blue-50 dark:bg-blue-950/20 rounded-lg p-2"><div className="text-[10px] font-semibold text-blue-600 mb-1">Variables:</div><div className="flex gap-1 flex-wrap">{VARIABLES.map((v) => (<button key={v} onClick={() => setTForm((p) => ({ ...p, body: p.body + v }))} className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-card border border-blue-200 dark:border-blue-800 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900 transition">{v}</button>))}</div></div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setShowTemplate(false)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button onClick={addTemplate} disabled={!tForm.name || !tForm.subject} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Create Template</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
