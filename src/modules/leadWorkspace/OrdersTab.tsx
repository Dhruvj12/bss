import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate, todayISO, uid } from '@/utils';
import { Plus, Package, ArrowRight, Upload, FileText, Trash2, Edit2, X, Check } from 'lucide-react';
import { MicButton } from '@/components/shared/NotesField';
import type { Lead } from '@/types';

interface LineItem { id: string; product_id: string; product_name: string; qty: number; unit_price: number; total: number; }
interface Props { lead: Lead; }

function LineItemsView({ items, gstPct }: { items: LineItem[]; gstPct: number }) {
  if (!items || items.length === 0) return null;
  const subtotal = items.reduce((s, l) => s + l.total, 0);
  const gstAmt = Math.round(subtotal * gstPct / 100);
  return (
    <div className="mt-2 border border-border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead><tr className="bg-muted/30 border-b border-border">
          <th className="text-left px-2 py-1.5 font-semibold text-muted-foreground">Product</th>
          <th className="text-center px-1 py-1.5 font-semibold text-muted-foreground">Qty</th>
          <th className="text-right px-2 py-1.5 font-semibold text-muted-foreground">Rate</th>
          <th className="text-right px-2 py-1.5 font-semibold text-muted-foreground">Amount</th>
        </tr></thead>
        <tbody>
          {items.map((li) => (
            <tr key={li.id} className="border-b border-border/40 last:border-0">
              <td className="px-2 py-1.5 font-medium">{li.product_name}</td>
              <td className="px-1 py-1.5 text-center">{li.qty}</td>
              <td className="px-2 py-1.5 text-right">{fmtCur(li.unit_price)}</td>
              <td className="px-2 py-1.5 text-right font-semibold">{fmtCur(li.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="px-3 py-2 bg-muted/10 border-t border-border space-y-0.5 text-xs">
        <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="font-semibold">{fmtCur(subtotal)}</span></div>
        {gstPct > 0 && <div className="flex justify-between"><span className="text-muted-foreground">GST {gstPct}%</span><span className="font-semibold">{fmtCur(gstAmt)}</span></div>}
        <div className="flex justify-between font-black pt-1 border-t border-border"><span>Total</span><span className="text-bss-red">{fmtCur(subtotal + gstAmt)}</span></div>
      </div>
    </div>
  );
}

function EditableLineItems({ items, gstPct, onChange, onGstChange, products, onAddCustom }: {
  items: LineItem[]; gstPct: number;
  onChange: (items: LineItem[]) => void;
  onGstChange: (pct: number) => void;
  products: { id: string; name: string; price: number }[];
  onAddCustom: (name: string) => { id: string; name: string; price: number };
}) {
  const [showPicker, setShowPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [addingNew, setAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const inp = "bg-transparent border-0 focus:outline-none focus:bg-white dark:focus:bg-gray-900 focus:ring-1 focus:ring-bss-red/30 rounded px-1 py-0.5 text-xs w-full";

  function updateLine(id: string, field: 'product_name' | 'qty' | 'unit_price', val: string | number) {
    const updated = items.map((l) => {
      if (l.id !== id) return l;
      const u = { ...l, [field]: field === 'product_name' ? val : Number(val) };
      u.total = u.qty * u.unit_price;
      return u;
    });
    onChange(updated);
  }
  function removeLine(id: string) {
    onChange(items.filter((l) => l.id !== id));
  }
  function addProduct(prod: { id: string; name: string; price: number }) {
    // Add if not already present
    if (items.some((l) => l.product_id === prod.id)) return;
    onChange([...items, { id: uid(), product_id: prod.id, product_name: prod.name, qty: 1, unit_price: prod.price || 0, total: prod.price || 0 }]);
  }
  function handleAddCustom() {
    if (!newName.trim()) return;
    const prod = onAddCustom(newName.trim());
    addProduct(prod);
    setNewName(''); setAddingNew(false);
  }

  const filteredPicker = products.filter((p) => p.name.toLowerCase().includes(pickerSearch.toLowerCase()));
  const subtotal = items.reduce((s, l) => s + l.total, 0);
  const gstAmt = Math.round(subtotal * gstPct / 100);

  return (
    <div className="border border-border rounded-lg overflow-hidden mb-2">
      {/* Product picker */}
      <div className="p-2 bg-muted/20 border-b border-border relative">
        {!showPicker ? (
          <button type="button" onClick={() => setShowPicker(true)} className="text-[11px] font-semibold text-bss-red hover:underline flex items-center gap-1">
            <Plus className="w-3 h-3" /> Add / Select Products
          </button>
        ) : (
          <div className="relative">
            <div className="flex gap-1 items-center">
              <input value={pickerSearch} onChange={(e) => setPickerSearch(e.target.value)} placeholder="Search products..." autoFocus
                className="flex-1 px-2 py-1 text-xs rounded border border-border bg-card  focus:outline-none" />
              <button type="button" onClick={() => { setShowPicker(false); setPickerSearch(''); setAddingNew(false); }}
                className="text-muted-foreground hover:text-foreground p-1"><X className="w-3 h-3" /></button>
            </div>
            <div className="absolute top-full left-0 right-8 mt-1 bg-card border border-border rounded-lg shadow-xl z-30 max-h-[200px] flex flex-col">
              <div className="overflow-y-auto flex-1">
                {filteredPicker.map((p) => {
                  const already = items.some((l) => l.product_id === p.id);
                  return (
                    <div key={p.id} onClick={() => !already && addProduct(p)}
                      className={`flex items-center gap-2.5 px-3 py-1.5 ${already ? 'opacity-40 cursor-not-allowed' : 'hover:bg-muted/30 cursor-pointer'}`}>
                      <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 ${already ? 'bg-bss-red border-bss-red' : 'border-gray-300'}`}>
                        {already && <Check className="w-2.5 h-2.5 text-white" />}
                      </div>
                      <span className="text-xs flex-1">{p.name}</span>
                      <span className="text-[10px] text-muted-foreground">{fmtCur(p.price)}</span>
                    </div>
                  );
                })}
                {filteredPicker.length === 0 && !addingNew && (
                  <div className="px-3 py-2 text-xs text-muted-foreground">No Products Found</div>
                )}
              </div>
              <div className="p-2 border-t border-border">
                {addingNew ? (
                  <div className="flex gap-1">
                    <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleAddCustom(); if (e.key === 'Escape') { setAddingNew(false); setNewName(''); } }}
                      placeholder="Product name..." className="flex-1 px-2 py-1 text-xs rounded border border-border bg-card  focus:outline-none" />
                    <button type="button" onClick={handleAddCustom} className="p-1 rounded bg-bss-red text-white"><Check className="w-3 h-3" /></button>
                    <button type="button" onClick={() => { setAddingNew(false); setNewName(''); }} className="p-1 rounded border border-border"><X className="w-3 h-3" /></button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setAddingNew(true)} className="text-[11px] font-semibold text-bss-red hover:underline flex items-center gap-1">
                    <Plus className="w-3 h-3" /> Add Custom Product
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {items.length > 0 ? (
        <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="bg-muted/40 border-b border-border">
            <th className="text-left px-2 py-1.5 font-semibold text-muted-foreground">Product</th>
            <th className="text-center px-1 py-1.5 font-semibold text-muted-foreground w-14">Qty</th>
            <th className="text-right px-2 py-1.5 font-semibold text-muted-foreground w-24">Rate</th>
            <th className="text-right px-2 py-1.5 font-semibold text-muted-foreground w-24">Amount</th>
            <th className="w-8"></th>
          </tr></thead>
          <tbody>
            {items.map((li) => (
              <tr key={li.id} className="border-b border-border/40 last:border-0">
                <td className="px-1 py-1"><input value={li.product_name} onChange={(e) => updateLine(li.id, 'product_name', e.target.value)} className={inp} /></td>
                <td className="px-1 py-1"><input type="number" min={1} value={li.qty} onChange={(e) => updateLine(li.id, 'qty', e.target.value)} className={`${inp} text-center`} /></td>
                <td className="px-1 py-1"><input type="number" min={0} value={li.unit_price} onChange={(e) => updateLine(li.id, 'unit_price', e.target.value)} className={`${inp} text-right`} /></td>
                <td className="px-2 py-1 text-right font-semibold">{fmtCur(li.total)}</td>
                <td className="px-1 py-1 text-center">
                  <button onClick={() => removeLine(li.id)} className="text-muted-foreground hover:text-bss-red p-0.5"><X className="w-3.5 h-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      ) : (
        <div className="text-center py-6 text-xs text-muted-foreground">No products added. Click "Add / Select Products" above.</div>
      )}

      {items.length > 0 && (
        <div className="px-3 py-2 bg-muted/10 border-t border-border space-y-1 text-xs">
          <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="font-semibold">{fmtCur(subtotal)}</span></div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">GST</span>
              <input type="number" min={0} max={100} value={gstPct} onChange={(e) => onGstChange(Number(e.target.value))}
                className="w-14 text-center px-1 py-0.5 rounded border border-border bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30 text-xs" />
              <span className="text-muted-foreground">% = {fmtCur(gstAmt)}</span>
            </div>
            <span className="font-semibold">{fmtCur(gstAmt)}</span>
          </div>
          <div className="flex justify-between font-black pt-1 border-t border-border"><span>Grand Total</span><span className="text-bss-red">{fmtCur(subtotal + gstAmt)}</span></div>
        </div>
      )}
    </div>
  );
}

export function OrdersTab({ lead }: Props) {
  const { updateLead, addActivity, products: storeProducts, addProduct } = useDataStore();
  const store = useDataStore();
  const [localProducts, setLocalProducts] = useState(storeProducts);

  function handleAddCustomProduct(name: string) {
    // Ad-hoc product typed straight into an order. It has no Vertical yet, so it
    // sits outside the hierarchy until an admin assigns one in Admin → Products.
    const prod = { id: uid(), name, price: 0, vertical_id: '', is_active: true, sort_order: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    addProduct(prod);
    setLocalProducts((p) => [...p, prod]);
    return { id: prod.id, name: prod.name, price: prod.price };
  }
  const [showPO, setShowPO] = useState(false);
  const [editingPO, setEditingPO] = useState(false);
  const [editingSO, setEditingSO] = useState(false);
  const [showSO, setShowSO] = useState(false);
  const [showCollSchedule, setShowCollSchedule] = useState(false);
  const [collDate, setCollDate] = useState('');
  const [collAmt, setCollAmt] = useState('');

  // Get line items from accepted quote
  const acceptedQuote = (lead.quotations || []).find((q) => q.status === 'Accepted');
  const quoteLines: LineItem[] = (acceptedQuote?.line_items || []) as LineItem[];
  const quoteGst: number = (acceptedQuote as any)?.gst_percent ?? 18;

  // PO form state
  const [poLines, setPoLines] = useState<LineItem[]>([]);
  const [poGst, setPoGst] = useState(18);
  const [poForm, setPoForm] = useState({ po_number: '', po_date: todayISO(), notes: '', scan_file: '' });
  const setPO = (k: string, v: string) => setPoForm((p) => ({ ...p, [k]: v }));

  // SO form state
  const [soLines, setSoLines] = useState<LineItem[]>([]);
  const [soGst, setSoGst] = useState(18);
  // The SO number is generated by the application, so the form only ever
  // captures the customer's own reference alongside it.
  const [soForm, setSoForm] = useState({ customer_so_ref: '', so_date: todayISO(), notes: '', attachment: '' });
  const setSO = (k: string, v: string) => setSoForm((p) => ({ ...p, [k]: v }));

  const inp = "w-full px-2.5 py-[7px] rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30";
  const lbl = "block text-[10px] text-muted-foreground font-semibold mb-0.5";

  function openPOForm() {
    setPoLines(quoteLines.length > 0 ? [...quoteLines.map((l) => ({ ...l, id: uid() }))] : []);
    setPoGst(quoteGst);
    setPoForm({ po_number: '', po_date: todayISO(), notes: '', scan_file: '' });
    setShowPO(true);
  }

  function openEditPO() {
    const existingLines = (lead.purchase_order as any)?.line_items || quoteLines.map((l) => ({ ...l, id: uid() }));
    setPoLines(existingLines);
    setPoGst((lead.purchase_order as any)?.gst_percent ?? 18);
    setPoForm({
      po_number: lead.purchase_order?.po_number || '',
      po_date: lead.purchase_order?.date || todayISO(),
      notes: lead.purchase_order?.notes || '',
      scan_file: (lead.purchase_order as any)?.scan_file || '',
    });
    setEditingPO(true);
  }

  function submitPO() {
    const subtotal = poLines.reduce((s, l) => s + l.total, 0);
    const gstAmt = Math.round(subtotal * poGst / 100);
    const total = subtotal + gstAmt;
    const po = {
      id: lead.purchase_order?.id || uid(),
      po_number: poForm.po_number || store.getNextNumber('po'),
      lead_id: lead.id,
      date: poForm.po_date || todayISO(),
      value: total, status: 'Active' as const,
      notes: poForm.notes, scan_file: poForm.scan_file || undefined,
      line_items: poLines, gst_percent: poGst, subtotal,
      created_at: lead.purchase_order?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    updateLead(lead.id, { purchase_order: po, stage: 'Order', next_action_date: todayISO() });
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'po_received', description: `📦 PO ${editingPO ? 'updated' : 'received'} — ${fmtCur(total)} (${po.po_number})`, created_by: '', created_at: new Date().toISOString() });
    setShowPO(false); setEditingPO(false);
  }

  function openSOForm() {
    const existingLines = (lead.purchase_order as any)?.line_items || quoteLines.map((l) => ({ ...l, id: uid() }));
    setSoLines(existingLines.length > 0 ? existingLines.map((l: LineItem) => ({ ...l, id: uid() })) : []);
    setSoGst((lead.purchase_order as any)?.gst_percent ?? 18);
    setSoForm({ customer_so_ref: '', so_date: todayISO(), notes: lead.purchase_order?.notes || '', attachment: '' });
    setShowSO(true);
  }

  function openEditSO() {
    const existingLines = (lead.sales_order as any)?.line_items || (lead.purchase_order as any)?.line_items || [];
    setSoLines(existingLines.map((l: LineItem) => ({ ...l })));
    setSoGst((lead.sales_order as any)?.gst_percent ?? (lead.purchase_order as any)?.gst_percent ?? 18);
    setSoForm({
      customer_so_ref: lead.sales_order?.customer_so_ref || '',
      so_date: lead.sales_order?.date || todayISO(),
      notes: lead.sales_order?.notes || '',
      attachment: (lead.sales_order as any)?.attachment || '',
    });
    setEditingSO(true);
  }

  function submitSO() {
    const subtotal = soLines.reduce((s, l) => s + l.total, 0);
    const gstAmt = Math.round(subtotal * soGst / 100);
    const total = subtotal + gstAmt;
    const so = {
      id: lead.sales_order?.id || uid(),
      // Issued once, by the application, and never rewritten by an edit.
      so_number: lead.sales_order?.so_number || store.getNextNumber('so'),
      customer_so_ref: soForm.customer_so_ref.trim() || undefined,
      date: soForm.so_date || todayISO(),
      value: total, status: (lead.sales_order?.status || 'Production') as any,
      notes: soForm.notes, attachment: soForm.attachment,
      line_items: soLines, gst_percent: soGst, subtotal,
      lead_id: lead.id, po_id: lead.purchase_order?.id || '',
      created_at: lead.sales_order?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    updateLead(lead.id, { sales_order: so, next_action_date: new Date(Date.now() + 7 * 864e5).toISOString().split('T')[0] });
    addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'so_issued', description: `📋 SO ${editingSO ? 'updated' : 'issued'} — ${so.so_number} — ${fmtCur(total)}`, created_by: '', created_at: new Date().toISOString() });
    setShowSO(false); setEditingSO(false);
  }

  const poLineItems: LineItem[] = (lead.purchase_order as any)?.line_items || quoteLines;
  const poGstPct: number = (lead.purchase_order as any)?.gst_percent ?? quoteGst;
  const soLineItems: LineItem[] = (lead.sales_order as any)?.line_items || poLineItems;
  const soGstPct: number = (lead.sales_order as any)?.gst_percent ?? poGstPct;

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* ── PURCHASE ORDER ── */}
        <div>
          <h3 className="text-xs font-bold mb-2">Purchase Order</h3>
          {lead.purchase_order && !editingPO ? (
            <div className="bg-card rounded-lg border-l-[3px] border-l-green-500 border border-border p-3">
              <div className="flex items-start justify-between mb-1">
                <div>
                  <div className="text-[10px] font-bold text-muted-foreground">PO Number</div>
                  <div className="text-sm font-bold">{lead.purchase_order.po_number}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-muted-foreground">PO Date</div>
                  <div className="text-xs font-semibold">{fmtDate(lead.purchase_order.date)}</div>
                </div>
              </div>
              <div className="text-xl font-extrabold text-green-600 mt-1">{fmtCur(lead.purchase_order.value)}</div>
              <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold ${lead.purchase_order.status === 'Completed' ? 'bg-green-100 dark:bg-green-950/30 text-green-600' : 'bg-amber-100 dark:bg-amber-950/30 text-amber-600'}`}>{lead.purchase_order.status}</span>
              <LineItemsView items={poLineItems} gstPct={poGstPct} />
              {lead.purchase_order.notes && <div className="text-[10px] text-muted-foreground mt-2">📝 {lead.purchase_order.notes}</div>}
              {(lead.purchase_order as any).scan_file && <div className="text-[10px] text-blue-600 mt-1 flex items-center gap-0.5"><FileText className="w-3 h-3" />{(lead.purchase_order as any).scan_file}</div>}
              <div className="flex gap-2 mt-2 pt-2 border-t border-border">
                <button onClick={openEditPO} className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-semibold border border-border hover:bg-muted transition"><Edit2 className="w-3 h-3" /> Edit PO</button>
                {!lead.sales_order && <button onClick={openSOForm} className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-semibold bg-blue-600 text-white hover:bg-blue-700"><ArrowRight className="w-3 h-3" /> Create SO</button>}
              </div>
            </div>
          ) : !editingPO ? (
            !showPO && <button onClick={openPOForm} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700"><Plus className="w-3 h-3" /> Record PO</button>
          ) : null}

          {/* PO form (new or edit) */}
          {(showPO || editingPO) && (
            <div className="card-bold p-5 mt-2">
              <h4 className="text-xs font-bold mb-3">{editingPO ? 'Edit' : 'Record'} Purchase Order</h4>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div><label className={lbl}>PO Number</label><input value={poForm.po_number} onChange={(e) => setPO('po_number', e.target.value)} className={inp} placeholder="Client PO#" /></div>
                <div><label className={lbl}>PO Date</label><input type="date" value={poForm.po_date} onChange={(e) => setPO('po_date', e.target.value)} className={inp} /></div>
              </div>
              <div className="mb-3">
                <label className={lbl}>Products / Line Items</label>
                <EditableLineItems items={poLines} gstPct={poGst} onChange={setPoLines} onGstChange={setPoGst} products={localProducts} onAddCustom={handleAddCustomProduct} />
              </div>
              <div className="mb-2">
                <div className="flex items-center justify-between">
                  <label className={lbl}>Notes</label>
                  <MicButton value={poForm.notes} onChange={(v) => setPO('notes', v)} />
                </div>
                <textarea value={poForm.notes} onChange={(e) => setPO('notes', e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Special Instructions — Type Or Dictate" />
              </div>
              <label className={lbl}>PO Scan / PDF</label>
              <label className="block border-2 border-dashed rounded-lg p-3 text-center cursor-pointer transition mb-3 border-border hover:border-gray-400">
                {poForm.scan_file ? <div className="flex items-center justify-center gap-2"><FileText className="w-4 h-4 text-green-600" /><span className="text-xs text-green-700">{poForm.scan_file}</span></div>
                  : <><Upload className="w-4 h-4 text-muted-foreground mx-auto mb-0.5" /><div className="text-[10px] text-muted-foreground">Drag or <span className="text-blue-600">browse</span></div></>}
                <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setPO('scan_file', f.name); }} />
              </label>
              <div className="flex gap-2">
                <button onClick={submitPO} disabled={poLines.length === 0} className="px-3 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">{editingPO ? 'Save Changes' : 'Record PO'}</button>
                <button onClick={() => { setShowPO(false); setEditingPO(false); }} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              </div>
            </div>
          )}
        </div>

        {/* ── SALES ORDER ── */}
        <div>
          <h3 className="text-xs font-bold mb-2">Sales Order</h3>
          {lead.sales_order && !editingSO ? (
            <div className="bg-card rounded-lg border-l-[3px] border-l-blue-500 border border-border p-3">
              <div className="flex items-start justify-between mb-1">
                <div>
                  <div className="text-[10px] font-bold text-muted-foreground">SO Number</div>
                  <div className="text-sm font-bold">{lead.sales_order.so_number}</div>
                  {lead.sales_order.customer_so_ref && (
                    <div className="text-[10px] text-muted-foreground mt-0.5">Customer ref · {lead.sales_order.customer_so_ref}</div>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold text-muted-foreground">SO Date</div>
                  <div className="text-xs font-semibold">{fmtDate(lead.sales_order.date)}</div>
                </div>
              </div>
              <div className="text-xl font-extrabold text-blue-600 mt-1">{fmtCur(lead.sales_order.value)}</div>
              <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold ${lead.sales_order.status === 'Completed' ? 'bg-green-100 dark:bg-green-950/30 text-green-600' : 'bg-blue-100 dark:bg-blue-950/30 text-blue-600'}`}>{lead.sales_order.status}</span>
              <LineItemsView items={soLineItems} gstPct={soGstPct} />
              {lead.sales_order.notes && <div className="text-[10px] text-muted-foreground mt-2">📝 {lead.sales_order.notes}</div>}
              <div className="flex gap-2 mt-2 pt-2 border-t border-border">
                <button onClick={openEditSO} className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-semibold border border-border hover:bg-muted transition"><Edit2 className="w-3 h-3" /> Edit SO</button>
              </div>
              {/* Status progression */}
              <div className="mt-2 pt-2 border-t border-border">
                <div className="text-[9px] font-semibold text-muted-foreground uppercase mb-1">Update Status</div>
                <div className="flex gap-1 flex-wrap">
                  {['Production', 'Dispatch Ready', 'Dispatched', 'Delivered', 'Installed', 'Completed'].map((st) => (
                    <button key={st} onClick={() => {
                      updateLead(lead.id, { sales_order: { ...lead.sales_order!, status: st as any } });
                      addActivity({ id: uid(), lead_id: lead.id, entity_type: 'lead', entity_id: lead.id, activity_type: 'stage_changed', description: `📦 SO → ${st}`, created_by: '', created_at: new Date().toISOString() });
                      if (st === 'Delivered' || st === 'Installed') updateLead(lead.id, { stage: 'Collection', next_action_date: todayISO() });
                    }} className={`px-1.5 py-0.5 rounded text-[9px] font-semibold transition ${lead.sales_order!.status === st ? 'bg-blue-600 text-white' : 'bg-muted text-muted-foreground hover:text-blue-600'}`}>{st}</button>
                  ))}
                </div>
              </div>
              {/* Schedule Collection */}
              <div className="mt-2 pt-2 border-t border-border">
                <div className="text-[9px] font-semibold text-muted-foreground uppercase mb-1">Schedule Collection</div>
                {((lead as any).collection_schedule || []).map((cs: any, i: number) => (
                  <div key={i} className={`flex items-center gap-2 text-[10px] mb-1 px-2 py-1 rounded ${cs.collected ? 'bg-green-50 dark:bg-green-950/10' : new Date(cs.date) < new Date() ? 'bg-red-50 dark:bg-red-950/10' : 'bg-muted/20'}`}>
                    <span className="font-semibold">{fmtDate(cs.date)}</span>
                    <span>{fmtCur(cs.amount)}</span>
                    <span className={`ml-auto font-bold ${cs.collected ? 'text-green-600' : new Date(cs.date) < new Date() ? 'text-bss-red' : 'text-muted-foreground'}`}>{cs.collected ? '✓ Collected' : new Date(cs.date) < new Date() ? 'OVERDUE' : 'Upcoming'}</span>
                  </div>
                ))}
                {!showCollSchedule ? (
                  <button onClick={() => setShowCollSchedule(true)} className="text-[10px] font-semibold text-blue-600 hover:underline mt-1">+ Schedule Collection</button>
                ) : (
                  <div className="flex gap-2 items-center mt-1">
                    <input type="date" value={collDate} onChange={(e) => setCollDate(e.target.value)} className={`w-36 ${inp}`} />
                    <input type="number" value={collAmt} onChange={(e) => setCollAmt(e.target.value)} placeholder="Amount ₹" className={`w-28 ${inp}`} />
                    <button onClick={() => {
                      if (!collDate || !collAmt) return;
                      const existing = (lead as any).collection_schedule || [];
                      updateLead(lead.id, { collection_schedule: [...existing, { date: collDate, amount: Number(collAmt), collected: false }] } as any);
                      setShowCollSchedule(false); setCollDate(''); setCollAmt('');
                    }} className="px-2 py-1 rounded text-[10px] font-semibold bg-bss-red text-white hover:bg-red-700">Add</button>
                    <button onClick={() => setShowCollSchedule(false)} className="text-[10px] text-muted-foreground">Cancel</button>
                  </div>
                )}
              </div>
            </div>
          ) : !editingSO && lead.purchase_order ? (
            !showSO && <button onClick={openSOForm} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-blue-600 text-white hover:bg-blue-700"><Plus className="w-3 h-3" /> Create SO</button>
          ) : !editingSO ? (
            <div className="text-xs text-muted-foreground py-4 text-center border border-dashed border-border rounded-lg">Record PO First</div>
          ) : null}

          {/* SO form (new or edit) */}
          {(showSO || editingSO) && (
            <div className="card-bold p-5 mt-2">
              <h4 className="text-xs font-bold mb-3">{editingSO ? 'Edit' : 'Create'} Sales Order</h4>
              {/* The SO number is the application's, not the user's. It is shown
                  so they know what it is, and cannot be typed over. */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div>
                  <label className={lbl}>SO Number</label>
                  <div className={`${inp} bg-muted/40 text-muted-foreground flex items-center`}>
                    {lead.sales_order?.so_number || 'Generated automatically on save'}
                  </div>
                </div>
                <div><label className={lbl}>SO Date</label><input type="date" value={soForm.so_date} onChange={(e) => setSO('so_date', e.target.value)} className={inp} /></div>
              </div>
              <div className="mb-3">
                <label className={lbl}>Customer SO Reference <span className="font-normal text-muted-foreground">(optional)</span></label>
                <input value={soForm.customer_so_ref} onChange={(e) => setSO('customer_so_ref', e.target.value)} className={inp}
                  placeholder="The customer's own order number, if they gave one" />
              </div>
              <div className="mb-3">
                <label className={lbl}>Products / Line Items</label>
                <EditableLineItems items={soLines} gstPct={soGst} onChange={setSoLines} onGstChange={setSoGst} products={localProducts} onAddCustom={handleAddCustomProduct} />
              </div>
              <div className="mb-2">
                <div className="flex items-center justify-between">
                  <label className={lbl}>Notes</label>
                  <MicButton value={soForm.notes} onChange={(v) => setSO('notes', v)} />
                </div>
                <textarea value={soForm.notes} onChange={(e) => setSO('notes', e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Type Or Dictate" />
              </div>
              <label className={lbl}>Attachment</label>
              <label className="block border-2 border-dashed rounded-lg p-3 text-center cursor-pointer transition mb-3 border-border hover:border-gray-400">
                {soForm.attachment ? <div className="flex items-center justify-center gap-2"><FileText className="w-4 h-4 text-green-600" /><span className="text-xs text-green-700">{soForm.attachment}</span></div>
                  : <><Upload className="w-4 h-4 text-muted-foreground mx-auto mb-0.5" /><div className="text-[10px] text-muted-foreground">Drag or <span className="text-blue-600">browse</span></div></>}
                <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) setSO('attachment', f.name); }} />
              </label>
              <div className="flex gap-2">
                <button onClick={submitSO} disabled={soLines.length === 0} className="px-3 py-1.5 rounded-md text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40">{editingSO ? 'Save Changes' : 'Create SO'}</button>
                <button onClick={() => { setShowSO(false); setEditingSO(false); }} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
