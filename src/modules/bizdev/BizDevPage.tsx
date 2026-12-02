import { useEffect, useMemo } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, pct, sum } from '@/utils';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export function BizDevPage() {
  const { setActiveModule } = useAppStore();
  const { leads, salespersons, sources, industries, regions } = useDataStore();
  useEffect(() => { setActiveModule('business development'); }, [setActiveModule]);

  const C = useMemo(() => {
    const won = leads.filter((l) => ['Order', 'Collection'].includes(l.stage)).length;
    const lost = leads.filter((l) => l.resolution_code?.includes('Lost')).length;
    const wr = pct(won, won + lost);
    const tPO = sum(leads.filter((l) => l.purchase_order), (l) => l.purchase_order?.value || 0);
    const srcChart = Object.entries(leads.reduce((acc: Record<string, number>, l) => {
      const s = sources.find((x) => x.id === l.source_id)?.name || 'Other';
      acc[s] = (acc[s] || 0) + 1; return acc;
    }, {})).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const spData = salespersons.map((sp) => {
      const my = leads.filter((l) => l.salesperson_id === sp.id);
      const w = my.filter((l) => ['Order', 'Collection'].includes(l.stage)).length;
      const lo = my.filter((l) => l.resolution_code?.includes('Lost')).length;
      return { name: sp.name.split(' ')[0], wr: pct(w, w + lo), leads: my.length };
    });
    return { won, lost, wr, tPO, srcChart, spData };
  }, [leads, salespersons, sources]);

  const indData = industries.map((ind) => ({ name: ind.name, count: leads.filter((l) => l.industry_id === ind.id).length })).filter((d) => d.count > 0);
  const regData = regions.map((r) => ({ name: r.name, count: leads.filter((l) => l.region_id === r.id).length })).filter((d) => d.count > 0);

  return (
    <div>
      <h1 className="text-xl font-extrabold mb-4">Business Development</h1>

      <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-4">
        {[
          { l: 'Won', v: C.won, c: '#16a34a' }, { l: 'Lost', v: C.lost, c: '#DC2626' },
          { l: 'Win Rate', v: `${C.wr}%`, c: '#16a34a' }, { l: 'Total Leads', v: leads.length, c: '#3b82f6' },
          { l: 'New Biz Value', v: fmtCur(C.tPO), c: '#DC2626' }, { l: 'Conversion', v: `${pct(C.won, leads.length)}%`, c: '#8b5cf6' },
        ].map(({ l, v, c }) => (
          <div key={l} className="card-quiet px-3 py-2">
            <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">{l}</div>
            <div className="text-lg font-extrabold" style={{ color: c }}>{v}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div className="card-bold p-5">
          <h4 className="text-[13px] font-bold mb-3">Lead Sources</h4>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={C.srcChart}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ededed" />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} axisLine={false} angle={-20} textAnchor="end" height={40} />
              <YAxis tick={{ fontSize: 10 }} axisLine={false} />
              <Tooltip contentStyle={{ background: 'var(--tooltip-bg, #1f2937)', border: '1px solid var(--tooltip-border, #374151)', borderRadius: 8, color: 'var(--tooltip-text, #fff)', fontSize: 11 }} />
              <Bar dataKey="value" fill="#DC2626" radius={[4, 4, 0, 0]} name="Leads" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card-bold p-5">
          <h4 className="text-[13px] font-bold mb-3">Win Rate By Salesperson</h4>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={C.spData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ededed" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} />
              <YAxis tick={{ fontSize: 10 }} axisLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={{ background: 'var(--tooltip-bg, #1f2937)', border: '1px solid var(--tooltip-border, #374151)', borderRadius: 8, color: 'var(--tooltip-text, #fff)', fontSize: 11 }} />
              <Bar dataKey="wr" fill="#16a34a" radius={[4, 4, 0, 0]} name="Win Rate %" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card-bold p-5">
          <h4 className="text-[13px] font-bold mb-3">By Industry</h4>
          {indData.map((d) => (
            <div key={d.name} className="mb-2">
              <div className="flex justify-between text-xs mb-0.5"><span>{d.name}</span><span className="font-bold">{d.count}</span></div>
              <div className="h-1.5 bg-muted rounded-full"><div className="h-full bg-purple-500 rounded-full" style={{ width: `${pct(d.count, leads.length)}%` }} /></div>
            </div>
          ))}
        </div>
        <div className="card-bold p-5">
          <h4 className="text-[13px] font-bold mb-3">By Region</h4>
          {regData.map((d) => (
            <div key={d.name} className="mb-2">
              <div className="flex justify-between text-xs mb-0.5"><span>{d.name}</span><span className="font-bold">{d.count}</span></div>
              <div className="h-1.5 bg-muted rounded-full"><div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct(d.count, leads.length)}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
