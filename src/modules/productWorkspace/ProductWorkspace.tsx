import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader } from '@/components/shared/Page';
import { useHierarchyFilter } from '@/hooks/useHierarchyFilter';
import { HierarchyFilterBar } from '@/components/shared/HierarchyFilterBar';
import { useHierarchy } from '@/services/hierarchy';
import { fmtCur, pct, sum } from '@/utils';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { STAGE_COLORS } from '@/types';
import { Search } from 'lucide-react';

export function ProductWorkspace() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const { leads, products, salespersons } = useDataStore();
  const hierarchy = useHierarchy();
  useEffect(() => { setActiveModule('products'); }, [setActiveModule]);

  const [selectedProd, setSelectedProd] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Standard hierarchy scope: Company View → Entity → Vertical → Salesperson → Period
  const scope = useHierarchyFilter();

  const pp = useMemo(() => {
    return products.filter((p) => p.is_active).map((p) => {
      // A product's Entity is always resolved through its Vertical.
      const vertical = hierarchy.verticals.find((v) => v.id === p.vertical_id);
      const entity = hierarchy.entities.find((e) => e.id === vertical?.entity_id);
      const myLeads = leads.filter((l) => l.product_ids.includes(p.id) && (!scope.salespersonId || l.salesperson_id === scope.salespersonId));
      const won = myLeads.filter((l) => ['Order', 'Collection'].includes(l.stage));
      const revenue = sum(won, (l) => (l.purchase_order?.value || 0) / Math.max(l.product_ids.length, 1));
      const pipeline = sum(myLeads.flatMap((l) => (l.quotations || []).filter((q) => q.status === 'Pending')), (q) => q.total || 0);
      return {
        ...p,
        entityId: entity?.id || '', entityName: entity?.name || '—',
        verticalName: vertical?.name || '—',
        leadCount: myLeads.length, wonCount: won.length, revenue, pipeline,
        customers: myLeads.map((l) => ({ id: l.id, name: l.organization, stage: l.stage, contact: l.contact_name, sp: l.salesperson_id })),
      };
    }).filter((p) => {
      // Entity → Vertical, in that order.
      if (scope.entityId && p.entityId !== scope.entityId) return false;
      if (scope.verticalId && p.vertical_id !== scope.verticalId) return false;
      return true;
    });
  }, [leads, products, hierarchy, scope.entityId, scope.verticalId, scope.salespersonId]);

  const filtered = search ? pp.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())) : pp;
  const sel = selectedProd ? pp.find((p) => p.id === selectedProd) : null;
  const totalRev = sum(pp, (p) => p.revenue);
  const chartData = pp.filter((p) => p.revenue > 0).map((p) => ({ name: p.name.split(' ').slice(0, 2).join(' '), revenue: Math.round(p.revenue / 1e3) }));
  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name?.split(' ')[0] || '';

  /** What each product sells, and to whom. */
  const exportPages = useMemo(() => [{
    name: 'Products',
    sections: [
      { title: 'Filters', meta: [
        ['Search', search || 'None'], ['Exported', new Date().toLocaleString('en-IN')],
      ] as Array<[string, string | number]> },
      {
        title: 'Products / Services',
        columns: [
          { key: 'product', label: 'Product / Service' },
          { key: 'entity', label: 'Entity' },
          { key: 'vertical', label: 'Vertical' },
          { key: 'price', label: 'Master Price' },
          { key: 'leads', label: 'Leads' },
          { key: 'won', label: 'Won' },
          { key: 'revenue', label: 'Revenue' },
          { key: 'pipeline', label: 'Open Pipeline' },
        ],
        rows: filtered.map((p: any) => ({
          product: p.name, entity: p.entityName, vertical: p.verticalName,
          price: p.price, leads: p.leadCount, won: p.wonCount,
          revenue: Math.round(p.revenue), pipeline: Math.round(p.pipeline),
        })),
      },
      {
        title: 'Who Buys What',
        columns: [
          { key: 'product', label: 'Product / Service' },
          { key: 'customer', label: 'Customer' },
          { key: 'contact', label: 'Contact' },
          { key: 'stage', label: 'Stage' },
        ],
        rows: filtered.flatMap((p: any) => p.customers.map((c: any) => ({
          product: p.name, customer: c.name, contact: c.contact, stage: c.stage,
        }))),
      },
    ],
  }], [filtered, search]);

  return (
    <div>
      <PageHeader
        title="Products / Services"
        purpose="What each one sells, and to whom."
        exportPages={exportPages}
      />
      <HierarchyFilterBar showPeriod={false} />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
        <KPI label="Products / Services" value={String(pp.length)} color="#8b5cf6" />
        <KPI label="Total Revenue" value={fmtCur(totalRev)} color="#DC2626" />
        <KPI label="Total Leads" value={String(sum(pp, (p) => p.leadCount))} color="#3b82f6" />
        <KPI label="Won Deals" value={String(sum(pp, (p) => p.wonCount))} color="#16a34a" />
      </div>

      {chartData.length > 0 && (
        <div className="card-bold p-5 mb-4">
          <h4 className="text-[13px] font-bold mb-3">Revenue By Product (₹K)</h4>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#ededed" />
              <XAxis type="number" tick={{ fontSize: 10 }} axisLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 9 }} width={100} axisLine={false} />
              <Tooltip contentStyle={{ background: 'var(--tooltip-bg, #1f2937)', border: '1px solid var(--tooltip-border, #374151)', borderRadius: 8, color: 'var(--tooltip-text, #fff)', fontSize: 11 }} formatter={(v: number) => `₹${v}K`} />
              <Bar dataKey="revenue" fill="#DC2626" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex gap-2 mb-3 items-center">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..." className="w-full pl-8 pr-3 py-[6px] rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-2 focus:ring-bss-red/20" />
        </div>
        {search && (
          <button onClick={() => setSearch('')} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-bss-red/10 text-bss-red border border-bss-red/30 hover:bg-bss-red/20 transition">Clear Filters</button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Product List */}
        <div className="space-y-1.5">
          {filtered.map((p) => (
            <button key={p.id} onClick={() => setSelectedProd(p.id)}
              className={`w-full text-left bg-card rounded-lg border p-3 transition ${selectedProd === p.id ? 'border-bss-red bg-red-50/20 dark:bg-red-950/10' : 'border-border hover:border-gray-300 dark:hover:border-gray-600'}`}>
              <div className="text-xs font-bold">{p.name}</div>
              <div className="text-[10px] text-muted-foreground">{p.entityName} › {p.verticalName} · {fmtCur(p.price)}</div>
              <div className="flex gap-3 mt-1 text-[10px]">
                <span className="text-blue-600">{p.leadCount} leads</span>
                <span className="text-green-600">{p.wonCount} won</span>
                <span className="text-bss-red">{fmtCur(p.revenue)}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Product Detail */}
        <div className="lg:col-span-2">
          {sel ? (
            <div className="card-bold p-5">
              <h3 className="text-sm font-bold mb-1">{sel.name}</h3>
              <div className="text-[11px] text-muted-foreground mb-3">
                <span className="font-semibold text-bss-red">{sel.entityName}</span> ›{' '}
                <span className="font-semibold text-purple-600">{sel.verticalName}</span> · {fmtCur(sel.price)}
                {!!sel.discount_percent && <> · {sel.discount_percent}% disc</>}
                {!!sel.dealer_discount_percent && <> · {sel.dealer_discount_percent}% dealer</>}
              </div>
              {sel.description && <p className="text-[11px] text-muted-foreground mb-3">{sel.description}</p>}
              <div className="grid grid-cols-4 gap-2 mb-4">
                <div className="bg-muted/20 rounded-lg p-2 text-center"><div className="text-[9px] text-muted-foreground uppercase font-semibold">Leads</div><div className="text-lg font-extrabold text-blue-600">{sel.leadCount}</div></div>
                <div className="bg-muted/20 rounded-lg p-2 text-center"><div className="text-[9px] text-muted-foreground uppercase font-semibold">Won</div><div className="text-lg font-extrabold text-green-600">{sel.wonCount}</div></div>
                <div className="bg-muted/20 rounded-lg p-2 text-center"><div className="text-[9px] text-muted-foreground uppercase font-semibold">Revenue</div><div className="text-lg font-extrabold text-bss-red">{fmtCur(sel.revenue)}</div></div>
                <div className="bg-muted/20 rounded-lg p-2 text-center"><div className="text-[9px] text-muted-foreground uppercase font-semibold">Pipeline</div><div className="text-lg font-extrabold text-purple-600">{fmtCur(sel.pipeline)}</div></div>
              </div>
              <h4 className="text-xs font-bold mb-2">Customers ({sel.customers.length})</h4>
              {sel.customers.map((c) => (
                <div key={c.id} onClick={() => navigate(`/crm/${c.id}`)} className="flex justify-between items-center py-1.5 px-2 rounded hover:bg-muted/30 cursor-pointer border-b border-border/30 last:border-0">
                  <div><div className="text-xs font-semibold">{c.name}</div><div className="text-[10px] text-muted-foreground">{c.contact} · {spName(c.sp)}</div></div>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: STAGE_COLORS[c.stage] + '18', color: STAGE_COLORS[c.stage] }}>{c.stage}</span>
                </div>
              ))}
              {sel.customers.length === 0 && <div className="text-center py-6 text-xs text-muted-foreground">No Customers For This Product</div>}
            </div>
          ) : (
            <div className="card-bold p-8 text-center text-xs text-muted-foreground">Select A Product To View Details</div>
          )}
        </div>
      </div>
    </div>
  );
}

function KPI({ label, value, color }: { label: string; value: string; color: string }) {
  return (<div className="card-quiet px-3 py-2"><div className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div><div className="text-lg font-extrabold" style={{ color }}>{value}</div></div>);
}
