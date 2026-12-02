import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import { CRM_STAGES, STAGE_COLORS, type CRMStage } from '@/types';
import { Plus, X, GitBranch, ArrowRight, Pencil, ShieldAlert } from 'lucide-react';
import { Req } from '@/components/shared/Req';
import { Select } from '@/components/shared/Select';
import { Confirm } from '@/components/shared/Confirm';
import { reservedMeaning } from '@/services/stageGates';

export function ResolutionMaster() {
  const { resolutions, addResolution, removeResolution, updateResolution, resolutionUsage } = useDataStore();
  const [showForm, setShowForm] = useState(false);
  /** The resolution being edited, or null when the form is adding a new one. */
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [form, setForm] = useState({ stage: 'Lead' as CRMStage, name: '', code: '', advances_stage: false });

  const blank = { stage: 'Lead' as CRMStage, name: '', code: '', advances_stage: false };
  const close = () => { setShowForm(false); setEditing(null); setForm(blank); };

  function openAdd() { setEditing(null); setForm(blank); setShowForm(true); }

  function openEdit(id: string) {
    const r = resolutions.find((x) => x.id === id);
    if (!r) return;
    setEditing(id);
    setForm({ stage: r.stage as CRMStage, name: r.name, code: r.code, advances_stage: r.advances_stage });
    setShowForm(true);
  }

  function handleSave() {
    if (!form.name || !form.code) return;
    if (editing) {
      updateResolution(editing, {
        stage: form.stage, name: form.name, code: form.code, advances_stage: form.advances_stage,
      });
    } else {
      addResolution({
        id: uid(), stage: form.stage, name: form.name, code: form.code,
        advances_stage: form.advances_stage, is_active: true,
        sort_order: resolutions.filter((r) => r.stage === form.stage).length,
        created_at: new Date().toISOString(),
      });
    }
    close();
  }

  /* Editing something the gates recognise by name is allowed, but never
     silently — the rule attached to the old name would simply stop firing. */
  const original = editing ? resolutions.find((r) => r.id === editing) : undefined;
  const reserved = original ? reservedMeaning(original.name) : null;
  const renaming = !!(original && reserved && form.name !== original.name);
  const affected = editing ? resolutionUsage(editing) : 0;
  const doomed = removing ? resolutions.find((r) => r.id === removing) : undefined;
  const doomedRule = doomed ? reservedMeaning(doomed.name) : null;

  // Auto-generate code from name + stage
  function autoCode(name: string, stage: CRMStage) {
    const suffix = stage[0];
    return `${name} - ${suffix}`;
  }

  const inp = "w-full px-2.5 py-2 rounded-md border border-border text-xs bg-card focus:outline-none focus:ring-2 focus:ring-bss-red/20";

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-bss-red" />
          <h3 className="text-sm font-bold">Resolution Masters</h3>
        </div>
        <button onClick={openAdd} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700 transition">
          <Plus className="w-3.5 h-3.5" /> Add Resolution
        </button>
      </div>

      <p className="text-xs text-muted-foreground mb-4">
        Every stage has its own set of resolutions. When a lead moves between stages on the CRM board, a resolution must be selected. Resolutions marked "Advances" will automatically move the lead to the next stage.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {CRM_STAGES.map((stage) => {
          const stageRes = resolutions.filter((r) => r.stage === stage).sort((a, b) => a.sort_order - b.sort_order);
          const color = STAGE_COLORS[stage];

          return (
            <div key={stage} className="card-bold p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                <h4 className="text-xs font-bold">{stage}</h4>
                <span className="text-[10px] text-muted-foreground ml-auto">{stageRes.length} resolutions</span>
              </div>
              <div className="space-y-1">
                {stageRes.map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/30 group border-b border-border/20 last:border-0">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium">{r.name}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">{r.code}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {r.advances_stage && (
                        <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-green-50 dark:bg-green-950/30 text-green-600 flex items-center gap-0.5">
                          <ArrowRight className="w-2.5 h-2.5" /> ADV
                        </span>
                      )}
                      <button
                        onClick={() => openEdit(r.id)}
                        title="Edit Resolution"
                        className="text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setRemoving(r.id)}
                        title="Remove Resolution"
                        className="text-gray-300 hover:text-bss-red opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
                {stageRes.length === 0 && (
                  <div className="text-center py-4 text-[10px] text-muted-foreground">
                    No Resolutions Configured
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Resolution Modal */}
      {showForm && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim p-4" onClick={close}>
          <div onClick={(e) => e.stopPropagation()} className="card-bold w-[min(460px,100%)] max-h-[90vh] overflow-y-auto p-5">
            <h3 className="text-sm font-bold mb-3">{editing ? 'Edit Resolution' : 'Add Resolution'}</h3>
            <div className="space-y-2.5">
              <div><label className="block text-[11px] font-semibold text-foreground mb-1">Stage <Req /></label>
                <Select value={form.stage} onChange={(e) => {
                  const stage = e.target.value as CRMStage;
                  setForm((p) => ({ ...p, stage, code: p.name ? autoCode(p.name, stage) : '' }));
                }} className={inp}>
                  {CRM_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select></div>
              <div><label className="block text-[11px] font-semibold text-foreground mb-1">Resolution Name <Req /></label>
                <input value={form.name} onChange={(e) => {
                  const name = e.target.value;
                  setForm((p) => ({ ...p, name, code: autoCode(name, p.stage) }));
                }} className={inp} placeholder="e.g. Meeting Fixed" /></div>
              <div><label className="block text-[11px] font-semibold text-foreground mb-1">Code <Req /></label>
                <input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} className={inp} placeholder="e.g. Meeting Fixed - P" />
                <p className="text-[9px] text-muted-foreground mt-0.5">Auto-generated from name + stage initial. Editable.</p></div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="adv" checked={form.advances_stage} onChange={(e) => setForm((p) => ({ ...p, advances_stage: e.target.checked }))} className="rounded" />
                <label htmlFor="adv" className="text-xs font-medium">Advances To Next Stage</label>
              </div>
              <p className="text-[10px] text-muted-foreground">When enabled, selecting this resolution on the CRM board will automatically move the lead to the next stage. The Workflow screen is drawn from this list, so it follows any change here on its own.</p>

              {editing && affected > 0 && (
                <p className="text-[10.5px] text-muted-foreground">
                  <strong className="text-foreground">{affected}</strong> lead{affected === 1 ? '' : 's'} currently
                  {' '}carry this resolution. Saving updates {affected === 1 ? 'it' : 'them all'} to the new wording.
                </p>
              )}

              {renaming && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg border-2 border-bss-red/40 bg-bss-red/[0.06]">
                  <ShieldAlert className="w-4 h-4 text-bss-red flex-shrink-0 mt-0.5" />
                  <div className="text-[10.5px] leading-relaxed">
                    <strong className="block text-bss-red">This Name Carries A Rule</strong>
                    {reserved} Renaming it from <strong>{original?.name}</strong> switches that rule off.
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={close} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button onClick={handleSave} disabled={!form.name || !form.code} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">{editing ? 'Save Changes' : 'Add Resolution'}</button>
            </div>
          </div>
        </div>
      )}

      <Confirm
        open={!!removing}
        title="Remove This Resolution?"
        body={(
          <>
            <span className="block font-semibold text-foreground">
              {doomed?.name} <span className="font-mono text-[11px]">({doomed?.code})</span>
            </span>
            <span className="block mt-1.5">
              It stops being offered at {doomed?.stage}. Leads that already carry it keep what was
              recorded — history is not rewritten.
            </span>
            {doomedRule && (
              <span className="block mt-1.5 text-bss-red font-semibold">It also carries a rule: {doomedRule}</span>
            )}
          </>
        )}
        confirmLabel="Yes, Remove It"
        cancelLabel="Keep It"
        onConfirm={() => { if (removing) removeResolution(removing); setRemoving(null); }}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
