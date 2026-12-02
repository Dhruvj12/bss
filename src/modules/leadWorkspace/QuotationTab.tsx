import { useState, useMemo } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid, fmtCur, fmtDate, todayISO } from '@/utils';
import { sendTemplateEmail } from '@/utils/gmail';
import { Plus, Upload, FileText, Trash2, Mail, Eye, Edit2, X, Check, ChevronDown } from 'lucide-react';
import type { Lead, QuotationLineItem } from '@/types';
import { MicButton } from '@/components/shared/NotesField';

interface Props { lead: Lead; onCompose?: (template: string) => void; }

// The quote builder works in the shared quotation line shape; product_name and
// unit_price stay editable here.
type LineItem = QuotationLineItem;

// ── Multi-select product dropdown ──────────────────────────────
function ProductDropdown({ products, selected, onToggle, onAddCustom }: {
  products: { id: string; name: string; price: number }[];
  selected: string[];
  onToggle: (id: string) => void;
  onAddCustom: (name: string) => { id: string; name: string; price: number };
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  function handleAdd() {
    if (!newName.trim()) return;
    const p = onAddCustom(newName.trim());
    onToggle(p.id);
    setNewName(''); setAdding(false);
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-2.5 py-[7px] rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30 text-left">
        <span className={selected.length === 0 ? 'text-muted-foreground' : ''}>
          {selected.length === 0 ? 'Select products...' : `${selected.length} product${selected.length > 1 ? 's' : ''} selected`}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-xl z-50 max-h-[240px] flex flex-col">
            <div className="p-2 border-b border-border">
              <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..." className="w-full px-2 py-1 text-xs rounded border border-border bg-card  focus:outline-none" />
            </div>
            <div className="overflow-y-auto flex-1">
              {filtered.map((p) => (
                <label key={p.id} className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-muted/30 cursor-pointer">
                  <input type="checkbox" checked={selected.includes(p.id)} onChange={() => onToggle(p.id)} className="accent-bss-red" />
                  <span className="text-xs flex-1">{p.name}</span>
                  <span className="text-[10px] text-muted-foreground">{fmtCur(p.price)}</span>
                </label>
              ))}
              {filtered.length === 0 && !adding && (
                <div className="px-3 py-2 text-xs text-muted-foreground">No Products Found</div>
              )}
            </div>
            <div className="p-2 border-t border-border">
              {adding ? (
                <div className="flex gap-1">
                  <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') { setAdding(false); setNewName(''); } }}
                    placeholder="Product name..." className="flex-1 px-2 py-1 text-xs rounded border border-border bg-card  focus:outline-none" />
                  <button type="button" onClick={handleAdd} className="p-1 rounded bg-bss-red text-white"><Check className="w-3 h-3" /></button>
                  <button type="button" onClick={() => { setAdding(false); setNewName(''); }} className="p-1 rounded border border-border"><X className="w-3 h-3" /></button>
                </div>
              ) : (
                <button type="button" onClick={() => setAdding(true)} className="text-[11px] font-semibold text-bss-red hover:underline flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Add Product
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Quote Preview Modal ──────────────────────────────────────
function QuotePreview({ q, lead, onClose }: { q: any; lead: Lead; onClose: () => void }) {
  const subtotal = (q.line_items || []).reduce((s: number, li: LineItem) => s + li.total, 0);
  const gstAmt = Math.round(subtotal * (q.gst_percent || 0) / 100);
  const grandTotal = subtotal + gstAmt;

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center scrim">
      <div className="bg-card rounded-xl w-[min(640px,96%)] max-h-[90vh] overflow-auto shadow-2xl">
        <div className="flex justify-between items-center px-5 py-3 border-b border-border sticky top-0 bg-card">
          <div>
            <div className="text-sm font-bold font-mono text-bss-red">{q.quotation_number}</div>
            <div className="text-[10px] text-muted-foreground">{fmtDate(q.date)} · {lead.organization}</div>
          </div>
          <button onClick={onClose}><X className="w-4 h-4 text-muted-foreground hover:text-foreground" /></button>
        </div>
        <div className="px-5 py-4">
          <div className="mb-4">
            <div className="text-[10px] font-bold text-muted-foreground uppercase mb-1">Bill To</div>
            <div className="text-sm font-bold">{lead.organization}</div>
            <div className="text-xs text-muted-foreground">{lead.contact_name} · {lead.contact_email}</div>
            {lead.address && <div className="text-xs text-muted-foreground">{lead.address}</div>}
          </div>
          <table className="w-full text-xs mb-4">
            <thead><tr className="bg-muted/30 border-b border-border">
              <th className="text-left px-2 py-1.5 font-bold">#</th>
              <th className="text-left px-2 py-1.5 font-bold">Product</th>
              <th className="text-right px-2 py-1.5 font-bold">Qty</th>
              <th className="text-right px-2 py-1.5 font-bold">Rate</th>
              <th className="text-right px-2 py-1.5 font-bold">Amount</th>
            </tr></thead>
            <tbody>
              {(q.line_items || []).map((li: LineItem, i: number) => (
                <tr key={li.id} className="border-b border-border/40">
                  <td className="px-2 py-1.5 text-muted-foreground">{i + 1}</td>
                  <td className="px-2 py-1.5 font-medium">{li.product_name}</td>
                  <td className="px-2 py-1.5 text-right">{li.qty}</td>
                  <td className="px-2 py-1.5 text-right">{fmtCur(li.unit_price)}</td>
                  <td className="px-2 py-1.5 text-right font-semibold">{fmtCur(li.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end">
            <div className="w-56 space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="font-semibold">{fmtCur(subtotal)}</span></div>
              {q.gst_percent > 0 && <>
                <div className="flex justify-between"><span className="text-muted-foreground">GST ({q.gst_percent}%)</span><span className="font-semibold">{fmtCur(gstAmt)}</span></div>
              </>}
              <div className="flex justify-between pt-1.5 border-t border-border font-black text-sm">
                <span>Total</span><span className="text-bss-red">{fmtCur(grandTotal)}</span>
              </div>
            </div>
          </div>
          {q.notes && <div className="mt-4 pt-3 border-t border-border"><div className="text-[10px] font-bold text-muted-foreground uppercase mb-1">Notes</div><div className="text-xs">{q.notes}</div></div>}
          {q.file_name && <div className="mt-2 flex items-center gap-1 text-xs text-blue-600"><FileText className="w-3.5 h-3.5" />{q.file_name}</div>}
        </div>
      </div>
    </div>
  );
}

// ── Quote Form (create/revise) ────────────────────────────────
function QuoteForm({ lead, quoteNo, existingLines, existingGst, existingNotes, onSave, onCancel, title }: {
  lead: Lead; quoteNo: string; existingLines?: LineItem[]; existingGst?: number; existingNotes?: string;
  onSave: (lines: LineItem[], gstPct: number, notes: string, fileName: string) => void;
  onCancel: () => void; title: string;
}) {
  const { products: storeProducts, addProduct } = useDataStore();
  const [localProducts, setLocalProducts] = useState(storeProducts);
  const [selectedIds, setSelectedIds] = useState<string[]>(existingLines?.map((l) => l.product_id) || []);
  const [lines, setLines] = useState<LineItem[]>(existingLines || []);
  const [gstPct, setGstPct] = useState(existingGst ?? 18);
  const [notes, setNotes] = useState(existingNotes || '');
  const [fileName, setFileName] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const inp = "w-full px-2 py-[5px] rounded border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30";

  function toggleProduct(id: string) {
    setSelectedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      // Sync lines
      setLines((prevLines) => {
        const newLines = [...prevLines];
        if (!prev.includes(id)) {
          // add
          const prod = localProducts.find((p) => p.id === id);
          if (prod) newLines.push({ id: uid(), product_id: id, product_name: prod.name, qty: 1, unit_price: prod.price || 0, total: prod.price || 0 });
        } else {
          // remove
          return newLines.filter((l) => l.product_id !== id);
        }
        return newLines;
      });
      return next;
    });
  }

  function addCustomProduct(name: string) {
    // Ad-hoc product typed straight into a quotation. It has no Vertical yet, so it
    // sits outside the hierarchy until an admin assigns one in Admin → Products.
    const prod = { id: uid(), name, price: 0, vertical_id: '', is_active: true, sort_order: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    addProduct(prod);
    setLocalProducts((p) => [...p, prod]);
    return prod;
  }

  function updateLine(id: string, field: 'product_name' | 'qty' | 'unit_price', val: string | number) {
    setLines((prev) => prev.map((l) => {
      if (l.id !== id) return l;
      const updated = { ...l, [field]: field === 'product_name' ? val : Number(val) };
      updated.total = updated.qty * updated.unit_price;
      return updated;
    }));
  }

  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const gstAmt = Math.round(subtotal * gstPct / 100);
  const grandTotal = subtotal + gstAmt;

  return (
    <div className="card-bold p-5 mb-4">
      <div className="flex items-center gap-2 mb-4">
        <FileText className="w-4 h-4 text-bss-red" />
        <span className="text-xs font-bold">{title} — {quoteNo}</span>
      </div>

      {/* Product selector */}
      <div className="mb-3">
        <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">Select Products</label>
        <ProductDropdown
          products={localProducts}
          selected={selectedIds}
          onToggle={toggleProduct}
          onAddCustom={addCustomProduct}
        />
      </div>

      {/* Line items table */}
      {lines.length > 0 && (
        <div className="mb-4 border border-border rounded-lg overflow-hidden">
          <table className="w-full text-xs">
            <thead><tr className="bg-muted/40 border-b border-border">
              <th className="text-left px-2.5 py-2 font-semibold text-muted-foreground">Product</th>
              <th className="text-center px-2 py-2 font-semibold text-muted-foreground w-16">Qty</th>
              <th className="text-right px-2 py-2 font-semibold text-muted-foreground w-28">Rate (₹)</th>
              <th className="text-right px-2 py-2 font-semibold text-muted-foreground w-28">Amount (₹)</th>
              <th className="w-8 py-2"></th>
            </tr></thead>
            <tbody>
              {lines.map((li, i) => (
                <tr key={li.id} className={`border-b border-border/40 last:border-0 ${i % 2 === 0 ? '' : 'bg-muted/10'}`}>
                  <td className="px-2 py-1.5">
                    <input value={li.product_name} onChange={(e) => updateLine(li.id, 'product_name', e.target.value)}
                      className="w-full bg-transparent border-0 focus:outline-none focus:bg-white dark:focus:bg-gray-900 focus:ring-1 focus:ring-bss-red/30 rounded px-1 py-0.5 text-xs font-medium" />
                  </td>
                  <td className="px-2 py-1.5">
                    <input type="number" min={1} value={li.qty} onChange={(e) => updateLine(li.id, 'qty', e.target.value)}
                      className="w-full text-center bg-transparent border-0 focus:outline-none focus:bg-white dark:focus:bg-gray-900 focus:ring-1 focus:ring-bss-red/30 rounded px-1 py-0.5 text-xs" />
                  </td>
                  <td className="px-2 py-1.5">
                    <input type="number" min={0} value={li.unit_price} onChange={(e) => updateLine(li.id, 'unit_price', e.target.value)}
                      className="w-full text-right bg-transparent border-0 focus:outline-none focus:bg-white dark:focus:bg-gray-900 focus:ring-1 focus:ring-bss-red/30 rounded px-1 py-0.5 text-xs" />
                  </td>
                  <td className="px-2 py-1.5 text-right font-semibold">{fmtCur(li.total)}</td>
                  <td className="px-2 py-1.5">
                    <button onClick={() => { setSelectedIds((p) => p.filter((x) => x !== li.product_id)); setLines((p) => p.filter((x) => x.id !== li.id)); }}
                      className="text-muted-foreground hover:text-bss-red transition"><X className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="px-3 py-2 bg-muted/10 border-t border-border space-y-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-muted-foreground font-semibold">Subtotal</span>
              <span className="font-bold">{fmtCur(subtotal)}</span>
            </div>
            <div className="flex justify-between items-center text-xs gap-3">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground font-semibold">GST</span>
                <div className="flex items-center gap-1">
                  <input type="number" min={0} max={100} value={gstPct} onChange={(e) => setGstPct(Number(e.target.value))}
                    className="w-14 text-center px-1 py-0.5 rounded border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30" />
                  <span className="text-xs text-muted-foreground">%</span>
                </div>
                <span className="text-muted-foreground">= {fmtCur(gstAmt)}</span>
              </div>
              <span className="font-bold">{fmtCur(gstAmt)}</span>
            </div>
            <div className="flex justify-between items-center pt-1 border-t border-border">
              <span className="text-xs font-black">Grand Total</span>
              <span className="text-sm font-black text-bss-red">{fmtCur(grandTotal)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Notes */}
      <div className="mb-3">
        <div className="flex items-center justify-between">
          <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">Notes</label>
          <MicButton value={notes} onChange={setNotes} />
        </div>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
          className="w-full px-2.5 py-[7px] rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30 resize-y"
          placeholder="Validity, payment terms, delivery — type or dictate" />
      </div>

      {/* File attachment */}
      <div className="mb-4">
        <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">Attach Quote File</label>
        <label onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) setFileName(f.name); }}
          className={`block border-2 border-dashed rounded-lg p-3 text-center cursor-pointer transition ${dragOver ? 'border-bss-red bg-red-50/20' : 'border-border hover:border-gray-400'}`}>
          {fileName ? (
            <div className="flex items-center justify-center gap-2">
              <FileText className="w-4 h-4 text-green-600" />
              <span className="text-xs font-semibold text-green-700 dark:text-green-400">{fileName}</span>
              <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setFileName(''); }} className="text-foreground hover:text-bss-red"><X className="w-3 h-3" /></button>
            </div>
          ) : (
            <>
              <Upload className="w-4 h-4 text-muted-foreground mx-auto mb-1" />
              <div className="text-[10px] text-muted-foreground">Drag & drop or <span className="text-blue-600 font-semibold">browse</span></div>
              <div className="text-[8px] text-muted-foreground mt-0.5">PDF, Excel, Word, Images</div>
            </>
          )}
          <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setFileName(f.name); }} accept=".pdf,.xlsx,.xls,.doc,.docx,.jpg,.png" />
        </label>
      </div>

      <div className="flex gap-2">
        <button onClick={() => onSave(lines, gstPct, notes, fileName)} disabled={lines.length === 0}
          className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition">
          Save Quotation
        </button>
        <button onClick={onCancel} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted transition">Cancel</button>
      </div>
    </div>
  );
}

// ── Main QuotationTab ────────────────────────────────────────
export function QuotationTab({ lead, onCompose }: Props) {
  const { updateLead, addActivity } = useDataStore();
  const [showForm, setShowForm] = useState(false);
  const [reviseId, setReviseId] = useState<string | null>(null);
  const [previewQ, setPreviewQ] = useState<any | null>(null);

  const quotes = lead.quotations || [];
  const nextQuoteNo = `Q${quotes.length + 1}`;

  function handleSave(lines: LineItem[], gstPct: number, notes: string, fileName: string) {
    const subtotal = lines.reduce((s, l) => s + l.total, 0);
    const gstAmt = Math.round(subtotal * gstPct / 100);
    const total = subtotal + gstAmt;

    const q = {
      id: uid(), quotation_number: nextQuoteNo, lead_id: lead.id,
      date: todayISO(), revision: 1, status: 'Sent' as const,
      line_items: lines, subtotal, gst_percent: gstPct, gst_amount: gstAmt,
      discount_amount: 0, total,
      file_name: fileName || undefined, notes,
      salesperson_id: lead.salesperson_id || '',
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    };

    updateLead(lead.id, {
      quotations: [...quotes, q],
      next_action_date: new Date(Date.now() + 3 * 864e5).toISOString().split('T')[0],
    });
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'quote_sent', description: `📄 Quotation ${nextQuoteNo} created — ${fmtCur(total)}`, created_by: '', created_at: new Date().toISOString() });
    setShowForm(false);
  }

  function handleRevise(baseQ: any, lines: LineItem[], gstPct: number, notes: string, fileName: string) {
    const subtotal = lines.reduce((s, l) => s + l.total, 0);
    const gstAmt = Math.round(subtotal * gstPct / 100);
    const total = subtotal + gstAmt;

    const rev = baseQ.revision + 1;
    const revised = {
      ...baseQ, id: uid(), revision: rev,
      quotation_number: `Q${quotes.length + 1}`,
      date: todayISO(), status: 'Sent' as const,
      line_items: lines, subtotal, gst_percent: gstPct, gst_amount: gstAmt, total,
      file_name: fileName || undefined, notes,
      updated_at: new Date().toISOString(), created_at: new Date().toISOString(),
    };
    updateLead(lead.id, { quotations: [...quotes, revised] });
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'quote_revised', description: `📄 Quote revised → ${revised.quotation_number} (Rev ${rev})`, created_by: '', created_at: new Date().toISOString() });
    setReviseId(null);
  }

  function acceptQuote(qId: string) {
    updateLead(lead.id, {
      quotations: quotes.map((q) => q.id === qId ? { ...q, status: 'Accepted' as const } : q),
      next_action_date: todayISO(),
    });
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'quote_accepted', description: `✅ Quotation accepted — ready for PO`, created_by: '', created_at: new Date().toISOString() });
  }

  function deleteQuote(qId: string) {
    updateLead(lead.id, { quotations: quotes.filter((q) => q.id !== qId) });
  }

  const revisingQ = reviseId ? quotes.find((q) => q.id === reviseId) : null;

  return (
    <div>
      {previewQ && <QuotePreview q={previewQ} lead={lead} onClose={() => setPreviewQ(null)} />}

      <div className="flex justify-between items-center mb-3">
        <h3 className="text-sm font-bold">Quotations ({quotes.length})</h3>
        {!showForm && !reviseId && quotes.length === 0 && (
          <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700 transition">
            <Plus className="w-3 h-3" /> Add Quote
          </button>
        )}
      </div>

      {/* New quote form */}
      {showForm && (
        <QuoteForm lead={lead} quoteNo={nextQuoteNo} title="New Quotation"
          onSave={handleSave} onCancel={() => setShowForm(false)} />
      )}

      {/* Revise form */}
      {revisingQ && (
        <QuoteForm lead={lead} quoteNo={`Q${quotes.length + 1}`} title={`Revising ${revisingQ.quotation_number}`}
          existingLines={revisingQ.line_items || []}
          existingGst={(revisingQ as any).gst_percent ?? 18}
          existingNotes={revisingQ.notes || ''}
          onSave={(lines, gst, notes, file) => handleRevise(revisingQ, lines, gst, notes, file)}
          onCancel={() => setReviseId(null)} />
      )}

      {/* Existing quotes list */}
      {quotes.length === 0 && !showForm && (
        <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-border rounded-lg">No Quotations Yet</div>
      )}
      {quotes.map((q) => {
        const lineItems: LineItem[] = q.line_items || [];
        const subtotal = lineItems.reduce((s: number, li: LineItem) => s + li.total, 0);
        const gstPct = (q as any).gst_percent ?? 0;
        const gstAmt = Math.round(subtotal * gstPct / 100);
        return (
          <div key={q.id} className="card-quiet p-4 mb-2">
            <div className="flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-bss-red">{q.quotation_number}</span>
                  {(q.revision || 1) > 1 && <span className="text-[9px] text-purple-600 font-bold bg-purple-50 dark:bg-purple-950/20 px-1.5 py-0.5 rounded">Rev {q.revision}</span>}
                  <span className="text-lg font-extrabold">{fmtCur(q.total)}</span>
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">{fmtDate(q.date)}</div>
                {/* Products summary */}
                {lineItems.length > 0 && (
                  <div className="mt-1.5 space-y-0.5">
                    {lineItems.map((li: LineItem) => (
                      <div key={li.id} className="text-[10px] flex gap-2">
                        <span className="font-medium truncate max-w-[180px]">{li.product_name}</span>
                        <span className="text-muted-foreground">×{li.qty}</span>
                        <span className="text-muted-foreground">@ {fmtCur(li.unit_price)}</span>
                        <span className="font-semibold ml-auto">{fmtCur(li.total)}</span>
                      </div>
                    ))}
                    {gstPct > 0 && <div className="text-[10px] text-muted-foreground">+ GST {gstPct}% = {fmtCur(gstAmt)}</div>}
                  </div>
                )}
                {q.notes && <div className="text-[10px] text-muted-foreground mt-1 italic">{q.notes}</div>}
                {(q as any).file_name && <div className="text-[10px] text-blue-600 mt-0.5 flex items-center gap-1"><FileText className="w-3 h-3" />{(q as any).file_name}</div>}
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold flex-shrink-0 ${q.status === 'Accepted' ? 'bg-green-100 dark:bg-green-950/30 text-green-600' : q.status === 'Rejected' ? 'bg-red-100 dark:bg-red-950/30 text-bss-red' : 'bg-blue-100 dark:bg-blue-950/30 text-blue-600'}`}>{q.status}</span>
            </div>
            <div className="flex gap-2 mt-2 pt-2 border-t border-border/50 flex-wrap">
              <button onClick={() => setPreviewQ(q)} className="text-[10px] text-muted-foreground hover:text-foreground font-semibold flex items-center gap-0.5"><Eye className="w-3 h-3" /> Preview</button>
              <button onClick={() => {
                const attachments: Array<{ name: string; url?: string }> = [];
                if ((q as any).file_name) attachments.push({ name: (q as any).file_name });
                attachments.push({ name: `Quotation ${q.quotation_number} - ${lead.organization}.pdf` });
                sendTemplateEmail(lead, 'quotation', attachments);
              }} className="text-[10px] text-blue-600 hover:underline font-semibold flex items-center gap-0.5"><Mail className="w-3 h-3" /> Email</button>
              {q.status !== 'Accepted' && q.status !== 'Rejected' && (
                <button onClick={() => acceptQuote(q.id)} className="text-[10px] text-green-600 hover:underline font-semibold">Accept → PO</button>
              )}
              {q.status !== 'Accepted' && !reviseId && !showForm && (
                <button onClick={() => setReviseId(q.id)} className="text-[10px] text-purple-600 hover:underline font-semibold flex items-center gap-0.5"><Edit2 className="w-3 h-3" /> Revise</button>
              )}
              <button onClick={() => deleteQuote(q.id)} className="text-[10px] text-foreground hover:text-bss-red font-semibold ml-auto flex items-center gap-0.5"><Trash2 className="w-3 h-3" /> Remove</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
