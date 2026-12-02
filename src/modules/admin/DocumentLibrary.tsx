import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import { FileText, X, Info, Mail, Upload, Plus, Pencil, Check } from 'lucide-react';
import { Confirm } from '@/components/shared/Confirm';

/**
 * COMPANY DOCUMENTS
 *
 * One box per kind of document the company sends — a brochure, a profile, a
 * price list — each holding a name and a public link.
 *
 * The list of kinds is the company's own, not the application's. A kind can
 * be renamed, removed, or added; adding one asks for a name and then makes
 * three things at once: this box, an email template that sends it, and the
 * matching button on a lead's Correspondence tab. That is the whole point of
 * adding one, so it would be strange to make it three separate errands.
 */

export function DocumentLibrary() {
  const store = useDataStore();
  const slots = store.documentSlots || [];
  const docs = store.companyDocuments || [];
  const templates = store.emailTemplates || [];

  const [adding, setAdding] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editUsage, setEditUsage] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);

  const inp = "w-full px-2.5 py-2 rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-2 focus:ring-bss-red/20";

  /** What is filed under a slot right now. */
  const fileFor = (key: string, label: string) =>
    docs.find((d: any) => (d.category || d.name) === key || (d.category || d.name) === label);

  function setFileField(key: string, label: string, field: 'name' | 'url', value: string) {
    const existing = fileFor(key, label);
    if (existing) {
      store.updateCompanyDocument?.(existing.id, field === 'name' ? { name: value } : { file_url: value });
    } else if (value) {
      store.addCompanyDocument?.({
        id: uid(),
        name: field === 'name' ? value : label,
        category: key,
        file_url: field === 'url' ? value : '',
        created_at: new Date().toISOString(),
      });
    }
  }

  function clearFile(key: string, label: string) {
    const existing = fileFor(key, label);
    if (existing) store.removeCompanyDocument?.(existing.id);
  }

  function handleAdd() {
    const label = newLabel.trim();
    if (!label) return;
    store.addDocumentSlot(label);
    setNewLabel('');
    setAdding(false);
  }

  function openEdit(id: string) {
    const s = slots.find((x) => x.id === id);
    if (!s) return;
    setEditing(id);
    setEditLabel(s.label);
    setEditUsage(s.usage);
  }

  function saveEdit() {
    if (!editing || !editLabel.trim()) return;
    store.updateDocumentSlot(editing, { label: editLabel.trim(), usage: editUsage.trim() });
    setEditing(null);
  }

  const doomed = removing ? slots.find((s) => s.id === removing) : undefined;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-bss-red" />
          <h3 className="text-sm font-bold">Company Documents</h3>
        </div>
        <button
          onClick={() => { setAdding(true); setNewLabel(''); }}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700 transition"
        >
          <Plus className="w-3.5 h-3.5" /> Add Document Type
        </button>
      </div>

      <div className="card-quiet border-l-[6px] border-l-bss-red p-4 mb-4">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-bss-red mt-0.5 flex-shrink-0" />
          <div className="text-[11px] leading-relaxed max-w-[80ch]">
            <p className="font-bold mb-1">How Documents Work</p>
            Give each one a <strong>name</strong> and a <strong>public link</strong> — a Google Drive
            or Dropbox share, or a page on your own site. When the matching email is sent, the link
            appears in the body as a clickable download, and a reminder lists the files so they can
            also be attached by hand.
            <br />
            <span className="text-bss-red font-semibold">Tip:</span> set Drive links to
            {' '}&ldquo;Anyone With The Link Can View&rdquo;, or the customer will be asked for access.
          </div>
        </div>
      </div>

      {/* Adding a kind — one question, then everything it needs is made. */}
      {adding && (
        <div className="card-bold p-5 mb-4">
          <div className="text-xs font-bold mb-2">New Document Type</div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              autoFocus
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setAdding(false); }}
              placeholder="Template Name (e.g. Case Studies)"
              className={`${inp} sm:flex-1`}
            />
            <div className="flex gap-2">
              <button onClick={() => setAdding(false)} className="px-3 py-2 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button onClick={handleAdd} disabled={!newLabel.trim()} className="px-4 py-2 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Create</button>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground mt-2">
            This creates the box below, an email template with a default message saying the link is
            attached, and a send button on every lead&rsquo;s Correspondence tab.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        {slots.map((slot) => {
          const f = fileFor(slot.key, slot.label);
          const url = f?.file_url || '';
          const tpl = templates.find((t: any) => t.category === slot.key);
          const isEditing = editing === slot.id;

          return (
            <div key={slot.id} className="card-bold p-5">
              {isEditing ? (
                <div className="space-y-1.5 mb-2">
                  <input
                    autoFocus
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditing(null); }}
                    className={inp}
                    placeholder="Name"
                  />
                  <input
                    value={editUsage}
                    onChange={(e) => setEditUsage(e.target.value)}
                    className={inp}
                    placeholder="What it is for"
                  />
                  <div className="flex gap-2 justify-end">
                    <button onClick={() => setEditing(null)} className="px-2.5 py-1 rounded-md text-[11px] font-semibold border border-border hover:bg-muted">Cancel</button>
                    <button onClick={saveEdit} disabled={!editLabel.trim()} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">
                      <Check className="w-3 h-3" /> Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2 mb-2 group">
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{slot.label}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{slot.usage}</div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => openEdit(slot.id)} title="Edit This Box" className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => setRemoving(slot.id)} title="Delete This Box" className="p-1 text-muted-foreground hover:text-bss-red transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {tpl && (
                <div className="flex flex-wrap gap-1 mb-2">
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                    <Mail className="w-2.5 h-2.5" />
                    {tpl.name}
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <input
                  value={f?.name || ''}
                  onChange={(e) => setFileField(slot.key, slot.label, 'name', e.target.value)}
                  placeholder="Document Name (e.g. Product Brochure 2026)"
                  className={inp}
                />
                <div className="flex gap-1.5 items-center">
                  <input
                    value={url}
                    onChange={(e) => setFileField(slot.key, slot.label, 'url', e.target.value)}
                    placeholder="https://drive.google.com/... (public link)"
                    className={`flex-1 min-w-0 ${inp}`}
                  />
                  {(f?.name || url) && (
                    <button
                      type="button"
                      onClick={() => clearFile(slot.key, slot.label)}
                      className="p-2 rounded-md text-foreground hover:text-bss-red hover:bg-red-50 dark:hover:bg-red-950/20 transition flex-shrink-0"
                      title="Clear This Document"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {url && !/^https?:\/\//.test(url) && (
                  <p className="text-[9px] text-amber-600">A link should start with https:// so it works from inside an email.</p>
                )}
              </div>
            </div>
          );
        })}

        {slots.length === 0 && (
          <div className="md:col-span-2 text-center py-10 text-[13px] text-muted-foreground">
            No Document Types Yet — Add One To Begin
          </div>
        )}
      </div>

      {/* Email Signature */}
      <div className="border-t-2 border-ink-soft pt-4 mt-4">
        <h3 className="text-sm font-bold mb-3">Email Signature</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold mb-1">Signature Text</label>
            <textarea
              value={store.emailSettings?.email_signature || ''}
              onChange={(e) => store.updateEmailSettings?.({ email_signature: e.target.value })}
              rows={4}
              className={`${inp} resize-y`}
              placeholder="Best Regards,&#10;Sales Team"
            />
            <p className="text-[9px] text-muted-foreground mt-1">This appears above the auto-generated &ldquo;Contact Us&rdquo; block in every email.</p>
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1">Signature Image / Photo</label>
            <label className="flex flex-col items-center justify-center py-6 border-2 border-dashed border-ink-soft rounded-lg cursor-pointer hover:border-bss-red/40 transition">
              <Upload className="w-5 h-5 text-muted-foreground mb-1" />
              <span className="text-[10px] text-bss-red font-semibold">Click To Upload Signature Image</span>
              <input type="file" className="hidden" accept="image/*" />
            </label>
          </div>
        </div>
      </div>

      <Confirm
        open={!!removing}
        title="Delete This Document Type?"
        body={(
          <>
            <span className="block font-semibold text-foreground">{doomed?.label}</span>
            <span className="block mt-1.5">
              The box goes, along with whatever is filed in it, its email template, and its button
              on the Correspondence tab. Emails already sent are not touched.
            </span>
          </>
        )}
        confirmLabel="Yes, Delete It"
        cancelLabel="Keep It"
        onConfirm={() => { if (removing) store.removeDocumentSlot(removing); setRemoving(null); }}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
