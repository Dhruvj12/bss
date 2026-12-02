import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader } from '@/components/shared/Page';
import { CRM_STAGES, STAGE_COLORS, type Lead, type CRMStage } from '@/types';
import { fmtCur, fmtDate, sum, matchesSearch } from '@/utils';
import { Plus, Search, LayoutGrid, List, BarChart3, Filter, Download } from 'lucide-react';
import { CRMBoard } from './CRMBoard';
import { SavedViews } from '@/components/shared/SavedViews';
import { exportToCSV, EXPORT_COLUMNS } from '@/utils/export';
import { Select } from '@/components/shared/Select';

export function CRMPage() {
  const navigate = useNavigate();
  const { setActiveModule, setModalOpen } = useAppStore();
  const { leads, salespersons, sources } = useDataStore();

  const [view, setView] = useState<'board' | 'list' | 'pipeline'>('board');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'All' | CRMStage>('All');
  const [spFilter, setSpFilter] = useState('');

  useEffect(() => { setActiveModule('crm'); }, [setActiveModule]);

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      // Completed deals are out of the pipeline entirely.
      if (l.deal_completed) return false;
      if (stageFilter !== 'All' && l.stage !== stageFilter) return false;
      if (spFilter && l.salesperson_id !== spFilter) return false;
      if (search) return matchesSearch(l.organization + ' ' + l.contact_name + ' ' + (l.department || ''), search);
      return true;
    });
  }, [leads, stageFilter, spFilter, search]);

  // When a lead is updated in the store, refresh the selected lead

  const sc: Record<string, number> = {};
  CRM_STAGES.forEach((st) => { sc[st] = leads.filter((l) => !l.deal_completed && l.stage === st).length; });

  const srcName = (id: string) => sources.find((s) => s.id === id)?.name || '—';
  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name || '';

  const exportPages = useMemo(() => [{
    name: 'Pipeline',
    sections: [
      { title: 'Filters', meta: [
        ['Stage', stageFilter], ['Salesperson', spFilter ? spName(spFilter) : 'Anyone'],
        ['Search', search || 'None'], ['Exported', new Date().toLocaleString('en-IN')],
      ] as Array<[string, string | number]> },
      { title: 'Leads By Stage', meta: CRM_STAGES.map((st) => [st, sc[st] || 0]) as Array<[string, string | number]> },
      {
        title: 'Pipeline',
        columns: [
          { key: 'organisation', label: 'Organisation' },
          { key: 'contact', label: 'Contact' },
          { key: 'stage', label: 'Stage' },
          { key: 'resolution', label: 'Resolution' },
          { key: 'source', label: 'Source' },
          { key: 'salesperson', label: 'Salesperson' },
          { key: 'quoted', label: 'Quoted Value' },
          { key: 'created', label: 'Created' },
        ],
        rows: filtered.map((l) => ({
          organisation: l.organization, contact: l.contact_name, stage: l.stage,
          resolution: l.resolution_code || '', source: srcName(l.source_id || ''),
          salesperson: spName(l.salesperson_id),
          quoted: (l.quotations || []).reduce((t, q) => t + (q.total || 0), 0),
          created: l.created_at.slice(0, 10),
        })),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }], [filtered, stageFilter, spFilter, search]);

  return (
    <div className="page-column">
      <PageHeader
        title="Pipeline"
        purpose="Where every open deal stands, and what moves it on."
        exportPages={exportPages}
        actions={
          <button
            onClick={() => setModalOpen('lead')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-bss-red text-white hover:bg-red-700 transition"
          >
            <Plus className="w-4 h-4" /> New Lead
          </button>
        }
      />

      {/* Filters row */}
      <div className="flex gap-2 items-center mb-3 flex-wrap">
        {/* Search */}
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search leads..."
            className="w-full pl-8 pr-3 py-[6px] rounded-md border border-border text-xs bg-card focus:outline-none focus:ring-2 focus:ring-bss-red/20"
          />
        </div>

        {/* Stage filter */}
        {(['All', ...CRM_STAGES] as const).map((st) => (
          <button
            key={st}
            onClick={() => setStageFilter(st)}
            className={`px-2.5 py-[5px] rounded-md text-[11px] font-medium border transition-colors ${stageFilter === st
              ? 'bg-bss-red text-white border-bss-red'
              : 'bg-card text-muted-foreground border-border hover:border-gray-400'
              }`}
          >
            {st}{st !== 'All' && ` (${sc[st] || 0})`}
          </button>
        ))}

        {/* Salesperson filter */}
        <Select
          value={spFilter}
          onChange={(e) => setSpFilter(e.target.value)}
          className="px-2 py-[5px] rounded-md border border-border text-[11px] bg-card focus:outline-none"
        >
          <option value="">All Salespersons</option>
          {salespersons.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
        </Select>

        {(search || stageFilter !== 'All' || spFilter) && (
          <button onClick={() => { setSearch(''); setStageFilter('All'); setSpFilter(''); }}
            className="inline-flex items-center gap-1 px-2 py-[5px] rounded-md text-[11px] font-semibold bg-bss-red/10 text-bss-red border border-bss-red/30 hover:bg-bss-red/20 transition">
            Clear Filters
          </button>
        )}

        {/* View toggle */}
        <SavedViews module="crm" currentFilters={{ stage: stageFilter, salesperson: spFilter, search }} onApply={(f) => { setStageFilter((f.stage || 'All') as any); setSpFilter(f.salesperson || ''); setSearch(f.search || ''); }} />
        <button onClick={() => exportToCSV(filtered as any[], 'crm_leads', EXPORT_COLUMNS.leads)} className="p-[5px] rounded-md border border-border bg-card text-muted-foreground hover:text-foreground transition" title="Export CSV">
          <Download className="w-3.5 h-3.5" />
        </button>
        <div className="flex border border-border rounded-md overflow-hidden">
          {[
            { key: 'board' as const, icon: LayoutGrid, label: 'Board' },
            { key: 'list' as const, icon: List, label: 'List' },
            { key: 'pipeline' as const, icon: BarChart3, label: 'Pipeline' },
          ].map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => setView(key)}
              title={label}
              className={`p-1.5 transition-colors ${view === key ? 'bg-bss-red text-white' : 'bg-card text-muted-foreground hover:bg-muted'}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Board View */}
      {view === 'board' && (
        <CRMBoard leads={filtered} onLeadClick={(l) => navigate(`/crm/${l.id}`)} />
      )}

      {/* List View */}
      {view === 'list' && (
        <div className="border border-border rounded-lg overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-muted/30">
                {['Organization', 'Contact', 'Stage', 'Resolution', 'Source', 'Salesperson', 'Follow-up'].map((h) => (
                  <th key={h} className="text-left px-3 py-2.5 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">No Leads Found</td></tr>
              )}
              {filtered.map((l) => (
                <tr
                  key={l.id}
                  onClick={() => navigate(`/crm/${l.id}`)}
                  className="border-b border-border/50 hover:bg-muted/20 cursor-pointer transition-colors"
                >
                  <td className="px-3 py-2 font-semibold">{l.organization}</td>
                  <td className="px-3 py-2 text-muted-foreground">{l.contact_name}</td>
                  <td className="px-3 py-2">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: STAGE_COLORS[l.stage] + '18', color: STAGE_COLORS[l.stage] }}>{l.stage}</span>
                  </td>
                  <td className="px-3 py-2 text-[11px]">{l.resolution_code || '—'}</td>
                  <td className="px-3 py-2 text-muted-foreground">{srcName(l.source_id || '')}</td>
                  <td className="px-3 py-2 text-muted-foreground">{spName(l.salesperson_id)}</td>
                  <td className={`px-3 py-2 ${l.follow_up_date && l.follow_up_date <= new Date().toISOString().split('T')[0] ? 'text-bss-red font-semibold' : 'text-muted-foreground'}`}>
                    {fmtDate(l.follow_up_date)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pipeline View */}
      {view === 'pipeline' && (
        <div className="card-bold p-5">
          <h4 className="text-[13px] font-bold mb-4">Sales Funnel</h4>
          {CRM_STAGES.map((st) => {
            const count = filtered.filter((l) => l.stage === st).length;
            const maxCount = Math.max(...CRM_STAGES.map((s) => filtered.filter((l) => l.stage === s).length), 1);
            const w = Math.max(25, (count / maxCount) * 100);
            const val = sum(filtered.filter((l) => l.stage === st).flatMap((l) => l.quotations || []), (q) => q.total || 0);

            return (
              <div key={st} className="flex items-center gap-3 mb-2">
                <div className="w-20 text-right text-xs font-semibold">{st}</div>
                <div className="flex-1 flex justify-center">
                  <div
                    className="rounded cursor-pointer hover:opacity-80 transition-opacity flex items-center justify-center text-white text-xs font-bold"
                    style={{ width: `${w}%`, height: 28, background: STAGE_COLORS[st] }}
                    onClick={() => setStageFilter(st)}
                  >
                    {count}
                  </div>
                </div>
                <div className="w-24 text-xs text-muted-foreground">{fmtCur(val)}</div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
