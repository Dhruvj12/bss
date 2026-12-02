import { useState, useEffect, useMemo } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader } from '@/components/shared/Page';
import { fmtDate } from '@/utils';
import { Archive, RotateCcw, Trash2, AlertTriangle } from 'lucide-react';

export function ArchivedPage() {
  const { setActiveModule } = useAppStore();
  const { archivedLeads, restoreLead, archiveLead } = useDataStore();
  useEffect(() => { setActiveModule('archive'); }, [setActiveModule]);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [typed, setTyped] = useState('');

  /** Everything that has been put away, and when. */
  const exportPages = useMemo(() => [{
    name: 'Archived Leads',
    sections: [
      { title: 'Summary', meta: [
        ['Archived Leads', (archivedLeads || []).length],
        ['Exported', new Date().toLocaleString('en-IN')],
      ] as Array<[string, string | number]> },
      {
        title: 'Archived Leads',
        columns: [
          { key: 'organisation', label: 'Organisation' },
          { key: 'contact', label: 'Contact' },
          { key: 'stage', label: 'Stage' },
          { key: 'resolution', label: 'Resolution' },
          { key: 'created', label: 'Created' },
        ],
        rows: (archivedLeads || []).map((l) => ({
          organisation: l.organization, contact: l.contact_name, stage: l.stage,
          resolution: l.resolution_code || '', created: l.created_at.slice(0, 10),
        })),
      },
    ],
  }], [archivedLeads]);

  return (
    <div>
      <PageHeader
        title="Archived Leads"
        purpose="Closed and dormant leads, kept rather than deleted."
        exportPages={exportPages}
      />
      {(archivedLeads || []).length === 0 && <div className="text-center py-12 text-xs text-muted-foreground border border-dashed border-border rounded-xl">No Archived Leads</div>}
      {(archivedLeads || []).map((l) => (
        <div key={l.id} className="card-quiet px-3 py-2.5 mb-1.5 flex items-center gap-3">
          <div className="flex-1 min-w-0"><div className="text-xs font-bold truncate">{l.organization}</div><div className="text-[10px] text-muted-foreground">{l.contact_name} · {l.stage} · {fmtDate(l.created_at)}</div></div>
          <button onClick={() => restoreLead(l.id)} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-blue-600 bg-blue-50 dark:bg-blue-950/20 hover:bg-blue-100 transition"><RotateCcw className="w-3 h-3" /> Unarchive</button>
          <button onClick={() => { setDeleteConfirm(l.id); setTyped(''); }} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold text-bss-red bg-red-50 dark:bg-red-950/20 hover:bg-red-100 transition"><Trash2 className="w-3 h-3" /> Delete</button>
        </div>
      ))}
      {deleteConfirm && (() => { const lead = (archivedLeads || []).find((l) => l.id === deleteConfirm); if (!lead) return null; return (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setDeleteConfirm(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(400px,95%)] shadow-2xl p-5">
            <div className="flex items-center gap-2 mb-2"><AlertTriangle className="w-4 h-4 text-bss-red" /><h3 className="text-sm font-bold">Delete Permanently</h3></div>
            <p className="text-xs text-muted-foreground mb-2">Type "<strong>{lead.organization}</strong>" to confirm deletion.</p>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} className="w-full px-2.5 py-2 rounded-md border border-border text-xs" placeholder={lead.organization} autoFocus />
            <div className="flex justify-end gap-2 mt-3">
              <button onClick={() => setDeleteConfirm(null)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button disabled={typed !== lead.organization} onClick={() => { /* permanently remove */ setDeleteConfirm(null); }} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-30">Delete</button>
            </div>
          </div>
        </div>
      ); })()}
    </div>
  );
}
