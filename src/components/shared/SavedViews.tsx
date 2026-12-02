import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import { Bookmark, Plus, X, Check } from 'lucide-react';

interface SavedViewsProps {
  module: string;
  currentFilters: Record<string, string>;
  onApply: (filters: Record<string, string>) => void;
}

// Simple saved views stored in localStorage
function getSavedViews(module: string): Array<{ id: string; name: string; filters: Record<string, string>; isDefault: boolean }> {
  try {
    const data = localStorage.getItem(`bss-saved-views-${module}`);
    return data ? JSON.parse(data) : [];
  } catch { return []; }
}

function setSavedViews(module: string, views: Array<{ id: string; name: string; filters: Record<string, string>; isDefault: boolean }>) {
  localStorage.setItem(`bss-saved-views-${module}`, JSON.stringify(views));
}

export function SavedViews({ module, currentFilters, onApply }: SavedViewsProps) {
  const [views, setViews] = useState(() => getSavedViews(module));
  const [showSave, setShowSave] = useState(false);
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);

  function saveView() {
    if (!name.trim()) return;
    const newView = { id: uid(), name: name.trim(), filters: { ...currentFilters }, isDefault: false };
    const updated = [...views, newView];
    setViews(updated);
    setSavedViews(module, updated);
    setShowSave(false);
    setName('');
  }

  function deleteView(id: string) {
    const updated = views.filter((v) => v.id !== id);
    setViews(updated);
    setSavedViews(module, updated);
  }

  function setDefault(id: string) {
    const updated = views.map((v) => ({ ...v, isDefault: v.id === id }));
    setViews(updated);
    setSavedViews(module, updated);
  }

  const hasFilters = Object.values(currentFilters).some((v) => v && v !== 'all' && v !== 'All' && v !== '');

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1 px-2 py-[5px] rounded-md text-[11px] font-medium border border-border bg-card hover:bg-muted transition text-muted-foreground"
      >
        <Bookmark className="w-3 h-3" />
        Views
        {views.length > 0 && <span className="text-[9px] px-1 py-0 rounded-full bg-bss-red/10 text-bss-red font-bold">{views.length}</span>}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 w-64 bg-card border border-border rounded-lg shadow-xl z-40 p-2">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-2 mb-1.5">Saved Views</div>

            {views.length === 0 && (
              <div className="px-2 py-4 text-center text-[11px] text-muted-foreground">No Saved Views Yet</div>
            )}

            {views.map((v) => (
              <div key={v.id} className="flex items-center gap-1 px-2 py-1.5 rounded hover:bg-muted/50 group">
                <button onClick={() => { onApply(v.filters); setOpen(false); }} className="flex-1 text-left text-xs font-medium truncate">
                  {v.name}
                  {v.isDefault && <span className="text-[8px] text-green-600 ml-1 font-bold">DEFAULT</span>}
                </button>
                <button onClick={() => setDefault(v.id)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-green-600 transition" title="Set As Default">
                  <Check className="w-3 h-3" />
                </button>
                <button onClick={() => deleteView(v.id)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-bss-red transition" title="Delete">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            <div className="border-t border-border mt-1.5 pt-1.5">
              {!showSave ? (
                <button
                  onClick={() => setShowSave(true)}
                  disabled={!hasFilters}
                  className="flex items-center gap-1 w-full px-2 py-1.5 rounded text-xs font-medium text-bss-red hover:bg-red-50 dark:hover:bg-red-950/10 transition disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Plus className="w-3 h-3" /> Save Current Filters
                </button>
              ) : (
                <div className="flex gap-1">
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="View name..."
                    className="flex-1 px-2 py-1 text-xs border border-border rounded focus:outline-none focus:ring-1 focus:ring-bss-red/30" autoFocus
                    onKeyDown={(e) => { if (e.key === 'Enter') saveView(); if (e.key === 'Escape') setShowSave(false); }} />
                  <button onClick={saveView} disabled={!name.trim()} className="px-2 py-1 rounded text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Save</button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
