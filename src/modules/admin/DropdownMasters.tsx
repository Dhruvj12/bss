import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import { Plus, X, List } from 'lucide-react';
import type { MasterItem } from '@/types';

import type { MasterTable } from '@/services/dataStore';

// Entities, Verticals and Products are NOT here — they are the business
// hierarchy and have their own dedicated pages, in hierarchy order.
//
// Salespersons come first: they are the list people add to most often, and
// they have no separate page of their own.
const MASTER_CONFIGS: { key: MasterTable; label: string }[] = [
  { key: 'sources', label: 'Lead Sources' },
  { key: 'industries', label: 'Industries' },
  { key: 'businessTypes', label: 'Business Types' },
  { key: 'businessCategories', label: 'Business Categories' },
  { key: 'departments', label: 'Departments' },
  { key: 'regions', label: 'Regions' },
  { key: 'priorities', label: 'Priorities' },
  { key: 'customerTypes', label: 'Customer Types' },
];

export function DropdownMasters() {
  const store = useDataStore();
  const salespersons = store.salespersons || [];

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <List className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">Dropdown Management</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Every dropdown in the application reads from these lists. Entities, Verticals and Products
        are managed on their own pages, in hierarchy order.
      </p>

      {/* Salespersons — the one list that is not just a dropdown value */}
      <div className="mb-5 max-w-md">
        <MasterList
          title="Salespersons"
          subtitle="Who owns leads, meetings and orders"
          items={salespersons.map((sp) => ({
            id: sp.id, name: sp.name, is_active: sp.is_active,
            sort_order: 0, created_at: sp.created_at, updated_at: sp.created_at,
          }))}
          onAdd={(name) => store.addSalesperson({
            id: uid(), name, email: '', role: 'Sales Executive',
            is_active: true, created_at: new Date().toISOString(),
          })}
          onRemove={(id) => store.removeSalesperson(id)}
          onUpdate={(id, name) => store.updateSalesperson(id, { name })}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {MASTER_CONFIGS.map(({ key, label }) => (
          <MasterList
            key={key}
            title={label}
            items={store[key] || []}
            onAdd={(name) => {
              store.addMasterItem(key, {
                id: uid(), name, is_active: true, sort_order: (store[key] || []).length,
                created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
              });
            }}
            onRemove={(id) => store.removeMasterItem(key, id)}
            onUpdate={(id, name) => store.updateMasterItem(key, id, { name })}
          />
        ))}
      </div>
    </div>
  );
}

function MasterList({ title, subtitle, items, onAdd, onRemove, onUpdate }: {
  title: string;
  subtitle?: string;
  items: MasterItem[];
  onAdd: (name: string) => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, name: string) => void;
}) {
  const [newItem, setNewItem] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  function handleAdd() {
    if (!newItem.trim()) return;
    onAdd(newItem.trim());
    setNewItem('');
  }

  function startEdit(item: MasterItem) {
    setEditingId(item.id);
    setEditingName(item.name);
  }

  function saveEdit() {
    if (editingId && editingName.trim()) {
      onUpdate(editingId, editingName.trim());
    }
    setEditingId(null);
    setEditingName('');
  }

  return (
    <div className="card-bold p-5">
      <h4 className="text-xs font-bold">{title}</h4>
      {subtitle && <p className="text-[10px] text-muted-foreground mt-0.5 mb-2.5">{subtitle}</p>}
      {!subtitle && <div className="mb-3" />}
      <div className="space-y-0.5 mb-3 max-h-[250px] overflow-y-auto">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/30 group border-b border-border/30 last:border-0">
            {editingId === item.id ? (
              <input
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onBlur={saveEdit}
                onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') { setEditingId(null); setEditingName(''); } }}
                className="flex-1 px-1.5 py-0.5 text-xs border border-bss-red/30 rounded bg-card focus:outline-none"
                autoFocus
              />
            ) : (
              <span
                className="text-xs cursor-pointer hover:text-bss-red transition"
                onDoubleClick={() => startEdit(item)}
                title="Double-Click To Edit"
              >
                {item.name}
              </span>
            )}
            <button
              onClick={() => onRemove(item.id)}
              className="text-gray-300 hover:text-bss-red opacity-0 group-hover:opacity-100 transition-opacity p-0.5"
              title="Remove"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        {items.length === 0 && (
          <div className="text-center py-4 text-xs text-muted-foreground">No Items</div>
        )}
      </div>
      <div className="flex gap-1.5">
        <input
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
          placeholder="Add new..."
          className="flex-1 px-2 py-1.5 text-xs border border-border rounded-md bg-card focus:outline-none focus:ring-1 focus:ring-bss-red/30"
        />
        <button
          onClick={handleAdd}
          disabled={!newItem.trim()}
          className="p-1.5 rounded-md bg-muted hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-30 transition"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
