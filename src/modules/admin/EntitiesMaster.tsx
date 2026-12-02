import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import { toast } from 'sonner';
import { Plus, X, Edit3, Check, Building2, Layers, Package, Star } from 'lucide-react';
import { Req } from '@/components/shared/Req';

/**
 * LEVEL 1 of the business hierarchy.
 * The administrator creates every business entity here first —
 * Verticals cannot be created until an Entity exists.
 */
export function EntitiesMaster() {
  const store = useDataStore();
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];

  const [name, setName] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const inp = "px-2.5 py-2 rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-2 focus:ring-bss-red/20";

  function addEntity() {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (entities.some((e) => e.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`"${trimmed}" already exists`);
      return;
    }
    store.addEntity({
      id: uid(), name: trimmed, is_active: true,
      sort_order: entities.length, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    setName('');
    toast.success(`Entity "${trimmed}" created`);
  }

  function saveEdit(id: string) {
    const trimmed = editName.trim();
    if (!trimmed) return;
    store.updateEntity(id, { name: trimmed });
    setEditId(null);
  }

  function doDelete(id: string) {
    const e = entities.find((x) => x.id === id);
    store.removeEntity(id);
    setConfirmDelete(null);
    toast.success(`Entity "${e?.name}" and everything beneath it was removed`);
  }

  const counts = (entityId: string) => {
    const vs = verticals.filter((v) => v.entity_id === entityId);
    const vIds = new Set(vs.map((v) => v.id));
    return { verticals: vs.length, products: products.filter((p) => vIds.has(p.vertical_id)).length };
  };

  return (
    <div className="w-full">
      {/* The page header above already names this section — this line only
          explains where entities sit in the hierarchy. */}
      <p className="text-xs text-muted-foreground mb-4">
        Create every business entity first. Each Vertical belongs to one Entity, and each Product / Service inherits its
        Entity through its Vertical. This is the top of the hierarchy — <strong>Entity → Vertical → Product / Service</strong>.
        One entity is the <strong>Default</strong>: the one the application assumes unless you pick another. You can change
        it at any time.
      </p>

      <div className="flex gap-2 mb-4 flex-wrap items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-semibold text-muted-foreground mb-1">Entity Name <Req /></label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name of the company you trade as"
            className={`w-full ${inp}`} onKeyDown={(e) => e.key === 'Enter' && addEntity()} />
        </div>
        <button onClick={addEntity} disabled={!name.trim()}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">
          <Plus className="w-3.5 h-3.5" /> Add Entity
        </button>
      </div>

      <div className="space-y-1.5">
        {entities.map((e) => {
          const c = counts(e.id);
          return (
            <div key={e.id} className="card-quiet px-3 py-2.5">
              <div className="flex items-center gap-2">
                {editId === e.id ? (
                  <>
                    <input value={editName} onChange={(ev) => setEditName(ev.target.value)} className={`flex-1 ${inp}`} autoFocus
                      onKeyDown={(ev) => { if (ev.key === 'Enter') saveEdit(e.id); if (ev.key === 'Escape') setEditId(null); }} />
                    <button onClick={() => saveEdit(e.id)} className="text-green-600 hover:text-green-700"><Check className="w-4 h-4" /></button>
                    <button onClick={() => setEditId(null)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
                  </>
                ) : (
                  <>
                    <Building2 className="w-3.5 h-3.5 text-bss-red flex-shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5">
                        <div className="text-xs font-bold">{e.name}</div>
                        {e.is_default && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-green-50 dark:bg-green-950/20 text-green-600">
                            <Star className="w-2.5 h-2.5" fill="currentColor" /> DEFAULT
                          </span>
                        )}
                      </div>
                      <div className="flex gap-3 mt-0.5 text-[10px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><Layers className="w-3 h-3" /> {c.verticals} verticals</span>
                        <span className="inline-flex items-center gap-1"><Package className="w-3 h-3" /> {c.products} products</span>
                      </div>
                    </div>
                    {/* Exactly one entity is the default; setting it here clears
                        it wherever it was before. */}
                    {!e.is_default && (
                      <button
                        onClick={() => { store.setDefaultEntity(e.id); toast.success(`"${e.name}" is now the default entity`); }}
                        className="text-[10px] font-semibold text-muted-foreground hover:text-green-600 whitespace-nowrap transition-colors"
                      >
                        Set As Default Entity
                      </button>
                    )}
                    <button onClick={() => { setEditId(e.id); setEditName(e.name); }} className="text-muted-foreground hover:text-foreground"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setConfirmDelete(e.id)} className="text-muted-foreground hover:text-bss-red"><X className="w-3.5 h-3.5" /></button>
                  </>
                )}
              </div>

              {confirmDelete === e.id && (
                <div className="mt-2 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-md px-3 py-2">
                  <div className="text-[11px] text-bss-red font-semibold mb-1.5">
                    Delete "{e.name}"? This also removes its {c.verticals} vertical(s), {c.products} product(s) and any targets set for them.
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => doDelete(e.id)} className="px-2.5 py-1 rounded text-[10px] font-semibold bg-bss-red text-white hover:bg-red-700">Delete</button>
                    <button onClick={() => setConfirmDelete(null)} className="px-2.5 py-1 rounded text-[10px] font-semibold border border-border hover:bg-muted">Cancel</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {entities.length === 0 && (
          <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-border rounded-lg">
            No entities yet. Add your first business entity to begin — nothing else can be configured until one exists.
          </div>
        )}
      </div>
    </div>
  );
}
