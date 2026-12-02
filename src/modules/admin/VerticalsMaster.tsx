import { useState, useEffect } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import { toast } from 'sonner';
import { Plus, X, Edit3, Check, Layers, Building2, Package, ArrowRight } from 'lucide-react';
import { Req } from '@/components/shared/Req';
import { Select } from '@/components/shared/Select';

/**
 * LEVEL 2 of the business hierarchy.
 * Creating a Vertical ALWAYS starts by selecting the Entity it belongs to.
 * One Entity can contain many Verticals; a Vertical belongs to exactly one Entity.
 */
export function VerticalsMaster() {
  const store = useDataStore();
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];

  // Step 1 of the form is always the Entity — but when there is only one
  // (typically the company itself), there is nothing to choose, so it is
  // selected already and the user goes straight to naming the vertical.
  const [entityId, setEntityId] = useState('');
  useEffect(() => {
    if (entities.length === 1 && !entityId) setEntityId(entities[0].id);
  }, [entities, entityId]);
  const [name, setName] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEntityId, setEditEntityId] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const inp = "px-2.5 py-2 rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-2 focus:ring-bss-red/20";

  function addVertical() {
    const trimmed = name.trim();
    if (!entityId || !trimmed) return;
    const clash = verticals.some((v) => v.entity_id === entityId && v.name.trim().toLowerCase() === trimmed.toLowerCase());
    if (clash) {
      toast.error(`"${trimmed}" already exists under this entity`);
      return;
    }
    store.addVertical({
      id: uid(), name: trimmed, entity_id: entityId, is_active: true,
      sort_order: verticals.length, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    setName(''); // keep the Entity selected so several verticals can be added in a row
    toast.success(`Vertical "${trimmed}" added to ${entities.find((e) => e.id === entityId)?.name}`);
  }

  function saveEdit(id: string) {
    if (!editName.trim() || !editEntityId) return;
    store.updateVertical(id, { name: editName.trim(), entity_id: editEntityId });
    setEditId(null);
  }

  function doDelete(id: string) {
    const v = verticals.find((x) => x.id === id);
    store.removeVertical(id);
    setConfirmDelete(null);
    toast.success(`Vertical "${v?.name}" and its products were removed`);
  }

  const productCount = (verticalId: string) => products.filter((p) => p.vertical_id === verticalId).length;

  return (
    <div className="w-full">
      {/* Named by the page header above; this line places it in the hierarchy. */}
      <p className="text-xs text-muted-foreground mb-4">
        Select the Entity first, then name the Vertical. One Entity can contain many Verticals —
        <strong> Entity → Vertical → Product</strong>.
      </p>

      {entities.length === 0 ? (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 text-xs text-amber-700 dark:text-amber-400">
          Create at least one Entity first — a Vertical must belong to an Entity.
        </div>
      ) : (
        <>
          {/* Add form — Entity always comes first */}
          <div className="card-bold p-5 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1.4fr_auto] gap-2 items-end">
              <div>
                <label className="block text-[10px] font-semibold text-muted-foreground mb-1">1. Entity <Req /></label>
                {entities.length === 1 ? (
                  <div className={`w-full ${inp} flex items-center gap-1.5 bg-muted/30`} title="Your Only Entity, Selected Automatically">
                    <Building2 className="w-3 h-3 text-bss-red flex-shrink-0" />
                    <span className="font-semibold truncate">{entities[0].name}</span>
                  </div>
                ) : (
                  <Select value={entityId} onChange={(e) => setEntityId(e.target.value)} className={`w-full ${inp}`}>
                    <option value="">Select Entity...</option>
                    {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </Select>
                )}
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground hidden md:block mb-2.5" />
              <div>
                <label className="block text-[10px] font-semibold text-muted-foreground mb-1">2. Vertical Name <Req /></label>
                <input value={name} onChange={(e) => setName(e.target.value)} disabled={!entityId}
                  placeholder={entityId ? 'e.g. Survey Equipment' : 'Select An Entity First'}
                  className={`w-full ${inp} disabled:opacity-50`} onKeyDown={(e) => e.key === 'Enter' && addVertical()} />
              </div>
              <button onClick={addVertical} disabled={!entityId || !name.trim()}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 whitespace-nowrap">
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Verticals grouped under their Entity */}
          <div className="space-y-3">
            {entities.map((entity) => {
              const own = verticals.filter((v) => v.entity_id === entity.id);
              return (
                <div key={entity.id} className="border border-border rounded-xl overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 bg-muted/30 border-b border-border">
                    <Building2 className="w-3.5 h-3.5 text-bss-red" />
                    <span className="text-xs font-bold">{entity.name}</span>
                    <span className="text-[10px] text-muted-foreground">· {own.length} vertical{own.length === 1 ? '' : 's'}</span>
                  </div>

                  {own.length === 0 ? (
                    <div className="px-3 py-3 text-[11px] text-muted-foreground">No verticals under this entity yet.</div>
                  ) : (
                    <div className="divide-y divide-border/50">
                      {own.map((v) => (
                        <div key={v.id} className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            {editId === v.id ? (
                              <>
                                <Select value={editEntityId} onChange={(e) => setEditEntityId(e.target.value)} className={`w-40 ${inp}`}>
                                  {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                                </Select>
                                <input value={editName} onChange={(e) => setEditName(e.target.value)} className={`flex-1 ${inp}`} autoFocus
                                  onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(v.id); if (e.key === 'Escape') setEditId(null); }} />
                                <button onClick={() => saveEdit(v.id)} className="text-green-600 hover:text-green-700"><Check className="w-4 h-4" /></button>
                                <button onClick={() => setEditId(null)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
                              </>
                            ) : (
                              <>
                                <Layers className="w-3 h-3 text-purple-500 flex-shrink-0" />
                                <div className="flex-1">
                                  <div className="text-xs font-semibold">{v.name}</div>
                                  <div className="text-[10px] text-muted-foreground inline-flex items-center gap-1">
                                    <Package className="w-3 h-3" /> {productCount(v.id)} products
                                  </div>
                                </div>
                                <button onClick={() => { setEditId(v.id); setEditName(v.name); setEditEntityId(v.entity_id); }}
                                  className="text-muted-foreground hover:text-foreground"><Edit3 className="w-3 h-3" /></button>
                                <button onClick={() => setConfirmDelete(v.id)} className="text-muted-foreground hover:text-bss-red"><X className="w-3 h-3" /></button>
                              </>
                            )}
                          </div>

                          {confirmDelete === v.id && (
                            <div className="mt-2 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-md px-3 py-2">
                              <div className="text-[11px] text-bss-red font-semibold mb-1.5">
                                Delete "{v.name}"? Its {productCount(v.id)} product(s) and any targets set for it are removed too.
                              </div>
                              <div className="flex gap-2">
                                <button onClick={() => doDelete(v.id)} className="px-2.5 py-1 rounded text-[10px] font-semibold bg-bss-red text-white hover:bg-red-700">Delete</button>
                                <button onClick={() => setConfirmDelete(null)} className="px-2.5 py-1 rounded text-[10px] font-semibold border border-border hover:bg-muted">Cancel</button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
