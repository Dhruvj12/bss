import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader } from '@/components/shared/Page';
import { fmtDate, todayISO, matchesSearch } from '@/utils';
import { MEETING_TYPES } from '@/constants';
import { Plus, Search, Check } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Req } from '@/components/shared/Req';

export function MeetingsPage() {
  const navigate = useNavigate();
  const { setActiveModule, setModalOpen } = useAppStore();
  const { meetings, salespersons, leads, updateMeeting } = useDataStore();
  useEffect(() => { setActiveModule('meetings'); }, [setActiveModule]);

  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [completing, setCompleting] = useState<string | null>(null);
  const [outcomeText, setOutcomeText] = useState('');
  const td = todayISO();

  const filtered = useMemo(() => {
    return meetings.filter((m) => {
      if (typeFilter !== 'all' && m.meeting_type !== typeFilter) return false;
      if (statusFilter === 'today' && m.date !== td) return false;
      else if (statusFilter && statusFilter !== 'today' && !['Completed', 'Scheduled'].includes(statusFilter) && m.meeting_type !== statusFilter) return false;
      else if (statusFilter === 'Completed' && m.status !== 'Completed') return false;
      else if (statusFilter === 'Scheduled' && m.status !== 'Scheduled') return false;
      if (search) return matchesSearch(m.customer_name + ' ' + m.contact_person, search);
      return true;
    });
  }, [meetings, typeFilter, statusFilter, search, td]);

  const todayMtgs = meetings.filter((m) => m.date === td);
  const completed = meetings.filter((m) => m.status === 'Completed').length;
  const scheduled = meetings.filter((m) => m.status === 'Scheduled').length;
  const byType = MEETING_TYPES.map((t) => ({
    name: t.split(' ')[0], total: meetings.filter((m) => m.meeting_type === t).length,
    done: meetings.filter((m) => m.meeting_type === t && m.status === 'Completed').length,
  }));
  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name || '';

  function completeMeeting() {
    if (!completing || !outcomeText) return;
    updateMeeting(completing, { outcome: outcomeText, status: 'Completed' });
    setCompleting(null);
    setOutcomeText('');
  }

  const exportPages = useMemo(() => [{
    name: 'Meetings',
    sections: [
      { title: 'Filters', meta: [
        ['Type', typeFilter === 'all' ? 'All Types' : typeFilter],
        ['Status', statusFilter || 'Any'],
        ['Search', search || 'None'],
        ['Exported', new Date().toLocaleString('en-IN')],
      ] as Array<[string, string | number]> },
      {
        title: 'Meetings',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'time', label: 'Time' },
          { key: 'customer', label: 'Customer' },
          { key: 'contact', label: 'Contact' },
          { key: 'type', label: 'Type' },
          { key: 'status', label: 'Status' },
          { key: 'purpose', label: 'Purpose' },
          { key: 'salesperson', label: 'Salesperson' },
        ],
        rows: filtered.map((m) => ({
          date: m.date, time: m.time, customer: m.customer_name,
          contact: m.contact_person, type: m.meeting_type, status: m.status,
          purpose: m.purpose || '',
          salesperson: salespersons.find((s) => s.id === m.salesperson_id)?.name || '',
        })),
      },
    ],
  }], [filtered, typeFilter, statusFilter, search, salespersons]);

  return (
    <div className="page-column">
      <PageHeader
        title="Meetings"
        purpose="Every visit and call, scheduled and completed."
        exportPages={exportPages}
        actions={
          <button onClick={() => setModalOpen('meeting')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-bss-red text-white hover:bg-red-700 transition">
            <Plus className="w-4 h-4" /> Log Meeting
          </button>
        }
      />

      {/* KPIs - clickable as filters */}
      <div className="grid grid-cols-3 md:grid-cols-7 gap-2 mb-3">
        {[
          { l: 'Today', v: todayMtgs.length, c: '#DC2626', filter: 'today' },
          { l: 'Total', v: meetings.length, c: '#6b6b6b', filter: '' },
          { l: 'Completed', v: completed, c: '#16a34a', filter: 'Completed' },
          { l: 'Scheduled', v: scheduled, c: '#d97706', filter: 'Scheduled' },
          ...MEETING_TYPES.map((t) => ({ l: t, v: meetings.filter((m) => m.meeting_type === t).length, c: '#3b82f6', filter: t })),
        ].map(({ l, v, c, filter }) => (
          <button key={l} onClick={() => setStatusFilter(statusFilter === filter ? '' : filter)}
            className={`bg-card rounded-lg border px-3 py-2 text-left transition ${statusFilter === filter ? 'border-bss-red ring-1 ring-bss-red/20' : 'border-border hover:border-gray-400'}`}>
            <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">{l}</div>
            <div className="text-lg font-extrabold" style={{ color: c }}>{v}</div>
          </button>
        ))}
      </div>

      {/* Chart */}
      <div className="card-bold p-5 mb-4">
        <h4 className="text-[13px] font-bold mb-3">Meetings By Type</h4>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={byType}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ededed" />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} />
            <YAxis tick={{ fontSize: 10 }} axisLine={false} />
            <Tooltip contentStyle={{ background: 'var(--tooltip-bg, #1f2937)', border: '1px solid var(--tooltip-border, #374151)', borderRadius: 8, color: 'var(--tooltip-text, #fff)', fontSize: 11 }} />
            <Bar dataKey="total" fill="#3b82f6" radius={[3, 3, 0, 0]} name="Total" />
            <Bar dataKey="done" fill="#16a34a" radius={[3, 3, 0, 0]} name="Completed" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Filters */}
      <div className="flex gap-2 items-center mb-3 flex-wrap">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search meetings..." className="w-full pl-8 pr-3 py-[6px] rounded-md border border-border text-xs bg-card focus:outline-none focus:ring-2 focus:ring-bss-red/20" />
        </div>
        {['all', ...MEETING_TYPES].map((t) => (
          <button key={t} onClick={() => setTypeFilter(t)} className={`px-2.5 py-[5px] rounded-md text-[11px] font-medium border transition ${typeFilter === t ? 'bg-bss-red text-white border-bss-red' : 'bg-card text-muted-foreground border-border'}`}>
            {t === 'all' ? 'All' : t}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="border border-border rounded-lg overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/30">
              {['Date', 'Time', 'Customer', 'Contact', 'Type', 'Purpose', 'Status', 'Person'].map((h) => (
                <th key={h} className="text-left px-3 py-2.5 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">No Meetings Found</td></tr>}
            {filtered.map((m) => {
              const matchedLead = leads.find((l) => l.organization === m.customer_name);
              return (
              <tr key={m.id} className="border-b border-border/50 hover:bg-muted/20 transition cursor-pointer" onClick={() => matchedLead && navigate(`/crm/${matchedLead.id}?tab=meetings`)}>
                <td className="px-3 py-2">{fmtDate(m.date)}</td>
                <td className="px-3 py-2">{m.time}</td>
                <td className="px-3 py-2 font-semibold">{m.customer_name}</td>
                <td className="px-3 py-2 text-muted-foreground">{m.contact_person}</td>
                <td className="px-3 py-2"><span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${m.meeting_type === 'New Prospect' ? 'bg-red-50 text-bss-red' : m.meeting_type === 'Existing Customer' ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'}`}>{m.meeting_type}</span></td>
                <td className="px-3 py-2 text-muted-foreground max-w-[200px] truncate">{m.purpose || '—'}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${m.status === 'Completed' ? 'bg-green-50 text-green-600' : m.status === 'Cancelled' ? 'bg-gray-100 text-foreground' : 'bg-amber-50 text-amber-600'}`}>{m.status}</span>
                    {m.status === 'Scheduled' && (
                      <button onClick={() => { setCompleting(m.id); setOutcomeText(''); }} className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-green-600 text-white hover:bg-green-700">✓</button>
                    )}
                  </div>
                </td>
                <td className="px-3 py-2 text-muted-foreground">{spName(m.salesperson_id)}</td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Complete Meeting Modal */}
      {completing && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setCompleting(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(420px,95%)] shadow-2xl p-5">
            <h3 className="text-sm font-bold mb-3">Complete Meeting</h3>
            <label className="block text-[11px] font-semibold text-foreground mb-1">Outcome <Req /></label>
            <input value={outcomeText} onChange={(e) => setOutcomeText(e.target.value)} placeholder="What was the result?" className="w-full px-2.5 py-2 rounded-md border border-border text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-bss-red/20" autoFocus />
            <div className="flex justify-end gap-2">
              <button onClick={() => setCompleting(null)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button onClick={completeMeeting} disabled={!outcomeText} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-green-600 text-white hover:bg-green-700 disabled:opacity-40">Mark Completed</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
