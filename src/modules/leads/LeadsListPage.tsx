import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { CRM_STAGES, STAGE_COLORS, type CRMStage } from '@/types';
import { todayISO, matchesSearch, fmtDate } from '@/utils';
import { PageHeader, Card, EmptyState, controlClass } from '@/components/shared/Page';
import { BulkUploadPanel } from '@/components/shared/BulkUploadPanel';
import { downloadLeadSheet, parseLeadSheet } from '@/services/bulkUpload';
import type { Lead } from '@/types';
import { Plus, Search, ArrowRight, Archive, GitMerge, Users, Upload } from 'lucide-react';
import { Select } from '@/components/shared/Select';

export function LeadsListPage() {
  const navigate = useNavigate();
  const { setActiveModule, setModalOpen } = useAppStore();
  const store = useDataStore();
  const { leads, salespersons, archiveLead, mergeLeads, bulkUpdateStage, bulkAssign } = store;
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  useEffect(() => { setActiveModule('leads'); }, [setActiveModule]);

  /** What the sheet's dropdowns are built from, and validated against. */
  const masters = () => ({
    salespersons: store.salespersons,
    sources: store.sources,
    industries: store.industries,
    regions: store.regions,
    priorities: store.priorities,
    products: store.products,
    channels: store.channels,
    leads: store.leads,
  });

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [spFilter, setSpFilter] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showMerge, setShowMerge] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [bulkStage, setBulkStage] = useState('');
  const [bulkSP, setBulkSP] = useState('');
  const td = todayISO();

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      // Completed deals live in Done Deals, and nowhere else.
      if (l.deal_completed) return false;
      if (stageFilter !== 'All' && l.stage !== stageFilter) return false;
      if (spFilter && l.salesperson_id !== spFilter) return false;
      if (search) return matchesSearch(l.organization + ' ' + l.contact_name + ' ' + (l.department || ''), search);
      return true;
    });
  }, [leads, stageFilter, spFilter, search]);

  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name?.split(' ')[0] || '';
  const overdue = (d?: string) => d && d <= td;

  function toggleSelect(id: string) {
    setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  function selectAll() { if (selected.size === filtered.length) setSelected(new Set()); else setSelected(new Set(filtered.map((l) => l.id))); }

  function handleMerge() {
    const ids = Array.from(selected);
    if (ids.length !== 2) return;
    mergeLeads(ids[0], ids[1]);
    setSelected(new Set()); setShowMerge(false);
  }

  function handleBulkStage() {
    if (!bulkStage) return;
    bulkUpdateStage(Array.from(selected), bulkStage as CRMStage);
    setSelected(new Set()); setShowBulk(false); setBulkStage('');
  }

  function handleBulkAssign() {
    if (!bulkSP) return;
    bulkAssign(Array.from(selected), bulkSP);
    setSelected(new Set()); setShowBulk(false); setBulkSP('');
  }

  const overdueCount = leads.filter((l) => !l.deal_completed && overdue(l.next_action_date)).length;

  /** What is on screen, as plain values, for CSV and Excel. */
  const exportRows = filtered.map((l) => ({
    organisation: l.organization,
    contact: l.contact_name,
    phone: l.contact_phone || '',
    email: l.contact_email || '',
    stage: l.stage,
    salesperson: salespersons.find((s) => s.id === l.salesperson_id)?.name || '',
    resolution: l.resolution_code || '',
    follow_up: l.next_action_date || l.follow_up_date || '',
    created: fmtDate(l.created_at),
  }));

  return (
    <div className="page-column">
      <PageHeader
        title="Leads"
        purpose={`${leads.length} in total${overdueCount > 0 ? ` · ${overdueCount} need action today` : ''}`}
        exportData={{
          columns: [
            { key: 'organisation', label: 'Organisation' },
            { key: 'contact', label: 'Contact' },
            { key: 'phone', label: 'Phone' },
            { key: 'email', label: 'Email' },
            { key: 'stage', label: 'Stage' },
            { key: 'salesperson', label: 'Salesperson' },
            { key: 'resolution', label: 'Resolution' },
            { key: 'follow_up', label: 'Follow-Up' },
            { key: 'created', label: 'Created' },
          ],
          rows: exportRows,
        }}
        actions={
          <>
            <button
              onClick={() => setShowBulkUpload(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <Upload className="w-3.5 h-3.5" /> Bulk Upload
            </button>
            <button
              onClick={() => setModalOpen('lead')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> New Lead
            </button>
          </>
        }
      />

      <Card padded={false}>
        {/* Filters */}
        <div className="flex gap-2 items-center flex-wrap px-5 py-3.5">
          <div className="relative flex-1 min-w-[180px] max-w-[260px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Leads"
              className={`${controlClass} w-full pl-8`}
            />
          </div>
          <Select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className={controlClass}>
            <option value="All">Any Stage</option>
            {CRM_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select value={spFilter} onChange={(e) => setSpFilter(e.target.value)} className={controlClass}>
            <option value="">Anyone</option>
            {salespersons.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
          </Select>
          {(search || stageFilter !== 'All' || spFilter) && (
            <button
              onClick={() => { setSearch(''); setStageFilter('All'); setSpFilter(''); }}
              className="text-[11.5px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear
            </button>
          )}
          <span className="text-[11px] text-muted-foreground ml-auto">{filtered.length} shown</span>
        </div>

        {/* Bulk actions appear only when something is selected */}
        {selected.size > 0 && (
          <div className="flex items-center gap-2 px-5 py-2.5 bg-muted/40 border-t border-ink-soft/60">
            <span className="text-[11.5px] font-medium">{selected.size} selected</span>
            <button onClick={() => setShowBulk(true)} className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground transition-colors">
              <Users className="w-3 h-3" /> Change Stage Or Owner
            </button>
            {selected.size === 2 && (
              <button onClick={() => setShowMerge(true)} className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground transition-colors">
                <GitMerge className="w-3 h-3" /> Merge
              </button>
            )}
            <button
              onClick={() => { Array.from(selected).forEach((id) => archiveLead(id)); setSelected(new Set()); }}
              className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground transition-colors"
            >
              <Archive className="w-3 h-3" /> Archive
            </button>
            <button onClick={() => setSelected(new Set())} className="text-[11.5px] text-muted-foreground hover:text-foreground ml-auto transition-colors">
              Clear Selection
            </button>
          </div>
        )}

        {/* Lead list — one hairline between rows, no card-per-row */}
        {filtered.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title="No Leads Match"
              hint={leads.length > 0 ? 'Try clearing the filters above.' : 'Create your first lead to get started.'}
              action={
                leads.length === 0 ? (
                  <button
                    onClick={() => setModalOpen('lead')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Lead
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5 px-5 py-2 border-t border-ink-soft/60 text-[11px] text-muted-foreground">
              <input
                type="checkbox"
                checked={selected.size === filtered.length && filtered.length > 0}
                onChange={selectAll}
                className="rounded"
              />
              <span>Select All</span>
            </div>
            {filtered.map((l) => {
              const isOverdue = overdue(l.next_action_date || l.follow_up_date);
              return (
                <div
                  key={l.id}
                  className={`flex items-center gap-3 px-5 py-3 border-t border-ink-soft/60 transition-colors ${
                    selected.has(l.id) ? 'bg-muted/40' : 'hover:bg-muted/25'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected.has(l.id)}
                    onChange={() => toggleSelect(l.id)}
                    className="rounded flex-shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: STAGE_COLORS[l.stage] }} title={l.stage} />
                  <div className="flex-1 min-w-0 cursor-pointer" onClick={() => navigate(`/crm/${l.id}`)}>
                    <div className="text-[12.5px] font-medium truncate">{l.organization}</div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {l.contact_name}{spName(l.salesperson_id) ? ` · ${spName(l.salesperson_id)}` : ''} · {l.stage}
                    </div>
                  </div>
                  {/* When this lead is due to be picked up again. */}
                  <div className="flex-1 min-w-0 cursor-pointer text-[11.5px]" onClick={() => navigate(`/crm/${l.id}`)}>
                    {(l.next_action_date || l.follow_up_date) ? (
                      <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-bss-red font-medium' : 'text-muted-foreground'}`}>
                        <ArrowRight className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">
                          {isOverdue ? 'Overdue · ' : 'Follow Up · '}
                          {fmtDate(l.next_action_date || l.follow_up_date)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">No Follow-Up Set</span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground w-24 text-right flex-shrink-0 truncate">
                    {l.resolution_code || '—'}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </Card>

      {/* Bulk upload — the same five steps used everywhere else */}
      {showBulkUpload && (
        <BulkUploadPanel<Lead>
          title="Bulk Upload Leads"
          whatFor="Download the sheet, fill in one lead per row, and upload it back."
          onGetSheet={() => downloadLeadSheet(masters())}
          onParse={(data) => parseLeadSheet(data, masters())}
          onImport={(records) => { records.forEach((l) => store.addLead(l)); return records.length; }}
          onClose={() => setShowBulkUpload(false)}
        />
      )}

      {/* Merge modal */}
      {showMerge && selected.size === 2 && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setShowMerge(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(400px,95%)] shadow-2xl p-5">
            <h3 className="text-sm font-bold mb-2 flex items-center gap-1.5"><GitMerge className="w-4 h-4 text-amber-500" /> Merge Leads</h3>
            <p className="text-xs text-muted-foreground mb-3">The second lead will be merged into the first. Quotations, payments, meetings, and contacts will be combined. The second lead will be deleted.</p>
            <div className="space-y-2 mb-4">
              {Array.from(selected).map((id, i) => { const ld = leads.find((l) => l.id === id); return ld ? <div key={id} className="px-3 py-2 rounded-lg border border-border text-xs"><strong>{i === 0 ? 'Keep: ' : 'Merge into above: '}</strong>{ld.organization} — {ld.contact_name}</div> : null; })}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowMerge(false)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button onClick={handleMerge} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700">Merge</button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk actions modal */}
      {showBulk && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setShowBulk(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(380px,95%)] shadow-2xl p-5">
            <h3 className="text-sm font-bold mb-3">Bulk Actions ({selected.size} leads)</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-semibold text-muted-foreground mb-1">Change Stage</label>
                <div className="flex gap-2">
                  <Select value={bulkStage} onChange={(e) => setBulkStage(e.target.value)} className="flex-1 px-2.5 py-[7px] rounded-md border border-border text-xs bg-card  focus:outline-none">
                    <option value="">Select stage...</option>
                    {CRM_STAGES.map((s) => <option key={s}>{s}</option>)}
                  </Select>
                  <button onClick={handleBulkStage} disabled={!bulkStage} className="px-3 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Apply</button>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-muted-foreground mb-1">Reassign To</label>
                <div className="flex gap-2">
                  <Select value={bulkSP} onChange={(e) => setBulkSP(e.target.value)} className="flex-1 px-2.5 py-[7px] rounded-md border border-border text-xs bg-card  focus:outline-none">
                    <option value="">Select person...</option>
                    {salespersons.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
                  </Select>
                  <button onClick={handleBulkAssign} disabled={!bulkSP} className="px-3 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Apply</button>
                </div>
              </div>
            </div>
            <div className="flex justify-end mt-4">
              <button onClick={() => setShowBulk(false)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
