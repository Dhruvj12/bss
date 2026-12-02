import { useMemo, useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, uid } from '@/utils';
import { toast } from 'sonner';
import { Plus, X, Package, Edit2, Check, Building2, Layers } from 'lucide-react';
import { Req } from '@/components/shared/Req';
import { MicButton } from '@/components/shared/NotesField';
import { Select } from '@/components/shared/Select';

const EMPTY = { name: '', vertical_id: '', price: '', description: '' };

/**
 * LEVEL 3 of the business hierarchy.
 * A Product requires only: Name, Vertical, Price, Description.
 * There is no Category — the Vertical automatically determines the Entity.
 */
export function ProductMaster() {
  const store = useDataStore();
  const { products, addProduct, updateProduct, removeProduct } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  // The form's Entity selector narrows the Vertical list; it is never stored on the product.
  const [formEntityId, setFormEntityId] = useState('');
  const [inlineEdit, setInlineEdit] = useState<{ id: string; name: string; price: string } | null>(null);
  const [filterEntity, setFilterEntity] = useState('');
  const [filterVertical, setFilterVertical] = useState('');

  const inp = "w-full px-2.5 py-2 rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-2 focus:ring-bss-red/20";
  const lbl = "block text-[11px] font-semibold text-foreground mb-1";

  const verticalById = useMemo(() => new Map(verticals.map((v) => [v.id, v])), [verticals]);
  const entityById = useMemo(() => new Map(entities.map((e) => [e.id, e])), [entities]);

  /** A product's Entity is always resolved through its Vertical — never stored directly. */
  const entityOf = (verticalId: string) => {
    const v = verticalById.get(verticalId);
    return v ? entityById.get(v.entity_id) : undefined;
  };

  // An entity must be chosen before its verticals are offered.
  const formVerticals = formEntityId ? verticals.filter((v) => v.entity_id === formEntityId) : [];
  const filterVerticals = filterEntity ? verticals.filter((v) => v.entity_id === filterEntity) : verticals;

  const visible = products.filter((p) => {
    if (filterVertical) return p.vertical_id === filterVertical;
    if (filterEntity) return verticalById.get(p.vertical_id)?.entity_id === filterEntity;
    return true;
  });

  function openAdd() {
    // Whatever the list is filtered to, else the default entity — one less
    // choice to make in the common case.
    const start = filterEntity || (entities.find((e) => e.is_default)?.id ?? '');
    setEditId(null); setForm({ ...EMPTY }); setFormEntityId(start); setShowForm(true);
  }

  function openEdit(id: string) {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    setEditId(id);
    setForm({
      name: p.name,
      vertical_id: p.vertical_id,
      price: String(p.price ?? ''),
      description: p.description || '',
    });
    setFormEntityId(verticalById.get(p.vertical_id)?.entity_id || '');
    setShowForm(true);
  }

  function handleSave() {
    if (!form.name.trim() || !form.vertical_id || !form.price) return;
    const fields = {
      name: form.name.trim(),
      vertical_id: form.vertical_id,
      price: Number(form.price),
      description: form.description.trim(),
      updated_at: new Date().toISOString(),
    };
    if (editId) {
      updateProduct(editId, fields);
      toast.success(`"${fields.name}" updated`);
    } else {
      addProduct({
        id: uid(), ...fields, is_active: true, sort_order: products.length,
        created_at: new Date().toISOString(),
      });
      toast.success(`"${fields.name}" added to ${verticalById.get(form.vertical_id)?.name}`);
    }
    setShowForm(false); setEditId(null); setForm({ ...EMPTY }); setFormEntityId('');
  }

  function saveInline() {
    if (!inlineEdit) return;
    updateProduct(inlineEdit.id, { name: inlineEdit.name, price: Number(inlineEdit.price), updated_at: new Date().toISOString() });
    setInlineEdit(null);
  }

  const headers = ['Product / Service', 'Entity', 'Vertical', 'Price', 'Description', ''];

  return (
    <div>
      <div className="flex items-center justify-end mb-1 flex-wrap gap-2">
        <button onClick={openAdd} disabled={verticals.length === 0}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition">
          <Plus className="w-3.5 h-3.5" /> Add Product / Service
        </button>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        A Product / Service belongs to one Vertical, and the Vertical determines the Entity automatically.
      </p>

      {verticals.length === 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 text-xs text-amber-700 dark:text-amber-400 mb-3">
          Create an Entity and at least one Vertical first — a Product / Service must belong to a Vertical.
        </div>
      )}

      {/* Filters follow the hierarchy: Entity → Vertical */}
      {verticals.length > 0 && (
        <div className="flex gap-2 mb-3 flex-wrap items-center">
          <Select value={filterEntity} onChange={(e) => { setFilterEntity(e.target.value); setFilterVertical(''); }}
            className="px-2 py-1.5 rounded-md border border-border text-[11px] bg-card ">
            <option value="">All Entities</option>
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
          <Select value={filterVertical} onChange={(e) => setFilterVertical(e.target.value)}
            className="px-2 py-1.5 rounded-md border border-border text-[11px] bg-card ">
            <option value="">All Verticals</option>
            {filterVerticals.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </Select>
          {(filterEntity || filterVertical) && (
            <button onClick={() => { setFilterEntity(''); setFilterVertical(''); }}
              className="px-2 py-1 rounded-md text-[10px] font-semibold bg-bss-red/10 text-bss-red border border-bss-red/30 hover:bg-bss-red/20 transition">
              Clear
            </button>
          )}
          <span className="text-[10px] text-muted-foreground ml-auto">{visible.length} of {products.length} products / services</span>
        </div>
      )}

      <div className="border border-border rounded-lg overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="bg-muted/30">
            {headers.map((h) => (
              <th key={h} className="text-left px-3 py-2.5 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border whitespace-nowrap">{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {visible.map((p) => {
              const vertical = verticalById.get(p.vertical_id);
              const entity = entityOf(p.vertical_id);
              return (
                <tr key={p.id} className="border-b border-border/50 hover:bg-muted/20 group">
                  <td className="px-3 py-2">
                    {inlineEdit?.id === p.id ? (
                      <input value={inlineEdit.name} onChange={(e) => setInlineEdit((i) => i ? { ...i, name: e.target.value } : i)}
                        className="w-full px-1.5 py-0.5 rounded border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30"
                        onKeyDown={(e) => { if (e.key === 'Enter') saveInline(); if (e.key === 'Escape') setInlineEdit(null); }} autoFocus />
                    ) : <span className="font-semibold">{p.name}</span>}
                  </td>
                  <td className="px-3 py-2">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-50 dark:bg-red-950/30 text-bss-red whitespace-nowrap">{entity?.name || '—'}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-50 dark:bg-purple-950/30 text-purple-600 whitespace-nowrap">{vertical?.name || '—'}</span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {inlineEdit?.id === p.id ? (
                      <input type="number" value={inlineEdit.price} onChange={(e) => setInlineEdit((i) => i ? { ...i, price: e.target.value } : i)}
                        className="w-24 px-1.5 py-0.5 rounded border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30"
                        onKeyDown={(e) => { if (e.key === 'Enter') saveInline(); if (e.key === 'Escape') setInlineEdit(null); }} />
                    ) : fmtCur(p.price)}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground max-w-[220px] truncate" title={p.description}>{p.description || '—'}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {inlineEdit?.id === p.id ? (
                        <>
                          <button onClick={saveInline} className="text-green-600 hover:text-green-700"><Check className="w-3.5 h-3.5" /></button>
                          <button onClick={() => setInlineEdit(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => setInlineEdit({ id: p.id, name: p.name, price: String(p.price) })} className="text-blue-500 hover:text-blue-700" title="Quick Edit"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => openEdit(p.id)} className="text-muted-foreground hover:text-foreground" title="Full Edit"><Edit2 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => removeProduct(p.id)} className="text-gray-300 hover:text-bss-red transition"><X className="w-3.5 h-3.5" /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr><td colSpan={headers.length} className="px-3 py-8 text-center text-xs text-muted-foreground">
                {products.length === 0 ? 'No products / services yet. Add one above.' : 'No products / services in this part of the hierarchy.'}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setShowForm(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(480px,95%)] max-h-[92vh] overflow-auto shadow-2xl p-5">
            <h3 className="text-sm font-bold mb-1">{editId ? 'Edit Product / Service' : 'Add Product / Service'}</h3>
            <p className="text-[10px] text-muted-foreground mb-3">The Vertical determines the Entity automatically.</p>

            <div className="space-y-2.5">
              <div>
                <label className={lbl}>Product / Service Name <Req /></label>
                <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={inp} autoFocus />
              </div>

              {/* Entity is a navigation aid for picking the Vertical — it is not stored on the product */}
              <div>
                <label className={lbl}>Select Entity <Req /></label>
                <Select value={formEntityId} onChange={(e) => { setFormEntityId(e.target.value); setForm((p) => ({ ...p, vertical_id: '' })); }} className={inp}>
                  <option value="">Select Entity...</option>
                  {entities.map((en) => <option key={en.id} value={en.id}>{en.name}</option>)}
                </Select>
              </div>

              <div>
                <label className={lbl}>Select Vertical <Req /></label>
                <Select value={form.vertical_id} onChange={(e) => setForm((p) => ({ ...p, vertical_id: e.target.value }))} className={inp} disabled={!formEntityId}>
                  <option value="">{formEntityId ? 'Select Vertical...' : 'Pick an entity first'}</option>
                  {formVerticals.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </Select>
                {form.vertical_id && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-muted-foreground bg-muted/30 rounded px-2 py-1">
                    <Building2 className="w-3 h-3 text-bss-red" />
                    <span className="font-semibold text-bss-red">{entityOf(form.vertical_id)?.name || '—'}</span>
                    <span>›</span>
                    <Layers className="w-3 h-3 text-purple-500" />
                    <span className="font-semibold text-purple-600">{verticalById.get(form.vertical_id)?.name}</span>
                    <span className="ml-auto">Entity Inherited Automatically</span>
                  </div>
                )}
              </div>

              <div>
                <label className={lbl}>
                  Price (₹) <Req />
                  <span className="font-normal text-muted-foreground ml-1">(Can be changed later)</span>
                </label>
                <input type="number" value={form.price} onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))} className={inp} />
                {/* The price is required because quotations start from it — but it
                    is only the master price, and every quotation can override it. */}
                <p className="text-[10px] text-muted-foreground mt-1">
                  This is the default price used when a quotation is created. You can change the price on any
                  individual quotation without touching this one.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className={lbl}>Description</label>
                  <MicButton
                    value={form.description}
                    onChange={(next) => setForm((p) => ({ ...p, description: next }))}
                  />
                </div>
                <textarea value={form.description} rows={2}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Type Or Dictate" className={`${inp} resize-y`} />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button onClick={handleSave} disabled={!form.name.trim() || !form.vertical_id || !form.price}
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">
                {editId ? 'Save Changes' : 'Add Product / Service'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
