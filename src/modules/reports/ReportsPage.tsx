import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { useHierarchyFilter } from '@/hooks/useHierarchyFilter';
import { PageHeader } from '@/components/shared/Page';
import { HierarchyFilterBar } from '@/components/shared/HierarchyFilterBar';
import { applyScopeToLeads, useHierarchy } from '@/services/hierarchy';
import { fmtCur, fmtDate, pct, sum, todayISO, daysBetween } from '@/utils';
import { exportToCSV } from '@/utils/export';
import { CRM_STAGES, STAGE_COLORS } from '@/types';
import { MEETING_TYPES } from '@/constants';
import { Download } from 'lucide-react';

const TABS = ['sales', 'entities', 'verticals', 'meetings', 'products', 'customers', 'quotations', 'collections', 'outstanding', 'bizdev', 'win_loss', 'finance', 'enquiries', 'channel'];

export function ReportsPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const store = useDataStore();
  const { meetings, salespersons, products, channels, enquiries, sources, industries, regions } = store;
  const hierarchy = useHierarchy();
  useEffect(() => { setActiveModule('reports'); }, [setActiveModule]);
  const [tab, setTab] = useState('sales');

  // Standard hierarchy scope: Company View → Entity → Vertical → Salesperson → Period
  const scope = useHierarchyFilter();
  const leads = useMemo(
    () => applyScopeToLeads(store.leads, scope, hierarchy.products, hierarchy.verticals),
    [store.leads, scope.entityId, scope.verticalId, scope.salespersonId, hierarchy],
  );

  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name || '';
  const srcName = (id?: string) => id ? sources.find((s) => s.id === id)?.name || '—' : '—';
  const prodName = (id?: string) => id ? products.find((p) => p.id === id)?.name?.split(' ').slice(0, 3).join(' ') || '—' : '—';
  const td = todayISO();

  // ─── Hierarchy roll-ups: Vertical → Entity → Company ─────
  const revenueOfLeads = (ls: typeof leads) => sum(ls, (l) => l.purchase_order?.value || 0);
  const collectedOfLeads = (ls: typeof leads) => sum(ls, (l) => sum(l.payments || [], (p) => p.amount));

  const verticalReport = useMemo(() => hierarchy.verticals.map((v) => {
    const vProducts = new Set(hierarchy.products.filter((p) => p.vertical_id === v.id).map((p) => p.id));
    const my = leads.filter((l) => (l.product_ids || []).some((pid) => vProducts.has(pid)));
    const won = my.filter((l) => ['Order', 'Collection'].includes(l.stage));
    return {
      id: v.id, name: v.name,
      entity: hierarchy.entityName(v.entity_id), entityId: v.entity_id,
      products: vProducts.size, leads: my.length, won: won.length,
      revenue: revenueOfLeads(won), collected: collectedOfLeads(my),
    };
  }), [hierarchy, leads]);

  const entityReport = useMemo(() => hierarchy.entities.map((e) => {
    const rows = verticalReport.filter((v) => v.entityId === e.id);
    return {
      id: e.id, name: e.name,
      verticals: rows.length,
      products: sum(rows, (r) => r.products),
      leads: sum(rows, (r) => r.leads),
      won: sum(rows, (r) => r.won),
      revenue: sum(rows, (r) => r.revenue),
      collected: sum(rows, (r) => r.collected),
    };
  }), [hierarchy, verticalReport]);

  // Computed
  const spReport = salespersons.map((sp) => {
    const my = leads.filter((l) => l.salesperson_id === sp.id);
    return { id: sp.id, name: sp.name, leads: my.length, quotes: sum(my, (l) => (l.quotations || []).length), won: my.filter((l) => ['Order', 'Collection'].includes(l.stage)).length, po: sum(my, (l) => l.purchase_order?.value || 0), col: sum(my, (l) => sum(l.payments || [], (p) => p.amount)), pipeline: sum(my, (l) => sum((l.quotations || []).filter((q) => q.status === 'Pending'), (q) => q.total || 0)) };
  });
  const allQ = leads.flatMap((l) => (l.quotations || []).map((q) => ({ ...q, cust: l.organization, sp: l.salesperson_id })));
  const allPay = leads.flatMap((l) => (l.payments || []).map((p) => ({ ...p, cust: l.organization, sp: l.salesperson_id })));
  const obc = leads.filter((l) => l.purchase_order).map((l) => {
    const paid = sum(l.payments || [], (p) => p.amount);
    const bal = (l.purchase_order!.value || 0) - paid;
    const days = Math.floor((Date.now() - new Date(l.purchase_order!.date).getTime()) / 864e5);
    const bucket = days <= 30 ? '0-30' : days <= 60 ? '31-60' : days <= 90 ? '61-90' : '90+';
    return { id: l.id, cust: l.organization, sp: l.salesperson_id, poVal: l.purchase_order!.value, paid, bal, days, bucket };
  }).filter((o) => o.bal > 0);
  const pp = useMemo(() => {
    const map: Record<string, any> = {};
    products.forEach((p) => {
      const vertical = hierarchy.verticals.find((v) => v.id === p.vertical_id);
      map[p.id] = {
        ...p,
        entity: hierarchy.entityName(vertical?.entity_id),
        vertical: vertical?.name || '—',
        leads: 0, qty: 0, val: 0,
      };
    });
    leads.forEach((l) => l.product_ids.forEach((pid) => {
      if (map[pid]) { map[pid].leads++; if (['Order', 'Collection'].includes(l.stage)) { map[pid].qty++; map[pid].val += (l.purchase_order?.value || 0) / Math.max(l.product_ids.length, 1); } }
    }));
    return Object.values(map);
  }, [leads, products, hierarchy]);


  /**
   * Every tab, as plain values, for export.
   *
   * The tables on screen render coloured chips and bold figures; a
   * spreadsheet wants the words behind them. This is that same data with the
   * presentation taken off — built from the very same computed arrays the
   * tables render from, so the two cannot disagree about the numbers.
   *
   * All fourteen tabs are built whether or not they are on screen, because
   * exporting only the open tab would quietly drop the other thirteen.
   */
  const exportSheets = useMemo(() => {
    const cols = (...names: string[]) => names.map((n) => ({ key: n, label: n }));
    const rows = (names: string[], data: any[][]) =>
      data.map((r) => Object.fromEntries(names.map((n, i) => [n, r[i]])));
    const sheet = (name: string, names: string[], data: any[][]) =>
      ({ name, columns: cols(...names), rows: rows(names, data) });

    const wlLeads = leads.filter((l) => ['Order', 'Collection'].includes(l.stage) || l.resolution_code?.includes('Lost'));
    const finLeads = leads.filter((l) => l.purchase_order);
    const ppTotal = sum(pp, (x: any) => x.val);

    return [
      sheet('Sales', ['Salesperson', 'Leads', 'Quotes', 'Won', 'PO Value', 'Collected', 'Pipeline'],
        spReport.map((s2: any) => [s2.name, s2.leads, s2.quotes, s2.won, s2.po, s2.col, s2.pipeline])),

      sheet('Entities', ['Entity', 'Verticals', 'Products', 'Leads', 'Won', 'Revenue', 'Collected'],
        [...entityReport.map((e: any) => [e.name, e.verticals, e.products, e.leads, e.won, e.revenue, e.collected]),
          ['COMPANY TOTAL', sum(entityReport, (e: any) => e.verticals), sum(entityReport, (e: any) => e.products),
            sum(entityReport, (e: any) => e.leads), sum(entityReport, (e: any) => e.won),
            sum(entityReport, (e: any) => e.revenue), sum(entityReport, (e: any) => e.collected)]]),

      sheet('Verticals', ['Entity', 'Vertical', 'Products', 'Leads', 'Won', 'Revenue', 'Collected'],
        verticalReport.map((v: any) => [v.entity, v.name, v.products, v.leads, v.won, v.revenue, v.collected])),

      sheet('Meetings', ['Type', 'Total', 'Completed', 'Scheduled', 'Completion %'],
        MEETING_TYPES.map((t) => {
          const total = meetings.filter((m) => m.meeting_type === t).length;
          const done = meetings.filter((m) => m.meeting_type === t && m.status === 'Completed').length;
          return [t, total, done, total - done, pct(done, total)];
        })),

      sheet('Products', ['Product', 'Entity', 'Vertical', 'Price', 'Leads', 'Sold', 'Revenue', 'Contribution %'],
        pp.map((x: any) => [x.name, x.entity, x.vertical, x.price, x.leads, x.qty, Math.round(x.val),
          ppTotal ? pct(x.val, ppTotal) : 0])),

      sheet('Customers', ['Customer', 'Contact', 'Stage', 'Source', 'Industry', 'Region', 'Since'],
        leads.map((l) => [l.organization, l.contact_name, l.stage, srcName(l.source_id),
          industries.find((i) => i.id === l.industry_id)?.name || '',
          regions.find((r) => r.id === l.region_id)?.name || '', fmtDate(l.created_at)])),

      sheet('Quotations', ['Date', 'Customer', 'Value', 'Revision', 'Margin %', 'Status', 'Salesperson'],
        allQ.map((q: any) => [fmtDate(q.date), q.cust, q.total, q.revision, q.margin_percent ?? '', q.status, spName(q.sp)])),

      sheet('Collections', ['Date', 'Customer', 'Amount', 'Type', 'Mode', 'UTR', 'Invoice'],
        allPay.map((x: any) => [fmtDate(x.date), x.cust, x.amount, x.payment_type, x.payment_mode,
          x.reference_number || '', x.invoice_number || ''])),

      sheet('Outstanding', ['Customer', 'PO Value', 'Paid', 'Balance', 'Ageing', 'Salesperson'],
        obc.map((o: any) => [o.cust, o.poVal, o.paid, o.bal, o.bucket, spName(o.sp)])),

      sheet('Business Development', ['Salesperson', 'New Customers', 'New Business Value', 'Win Rate %'],
        salespersons.map((sp) => {
          const my = leads.filter((l) => l.salesperson_id === sp.id);
          const w = my.filter((l) => ['Order', 'Collection'].includes(l.stage)).length;
          const lo = my.filter((l) => l.resolution_code?.includes('Lost')).length;
          return [sp.name, w, sum(my, (l) => l.purchase_order?.value || 0), pct(w, w + lo)];
        })),

      sheet('Win Loss', ['Customer', 'Stage', 'Resolution', 'Result', 'Value', 'Salesperson', 'Days Open'],
        wlLeads.map((l) => {
          const won = ['Order', 'Collection'].includes(l.stage);
          const days = Math.floor((Date.now() - new Date(l.created_at).getTime()) / 864e5);
          return [l.organization, l.stage, l.resolution_code || '', won ? 'Won' : 'Lost',
            l.purchase_order?.value || sum(l.quotations || [], (q) => q.total || 0),
            spName(l.salesperson_id), days];
        })),

      sheet('Finance', ['Customer', 'PO Value', 'Collected', 'Outstanding', 'Recovery %', 'Days Since PO'],
        finLeads.map((l) => {
          const poVal = l.purchase_order!.value;
          const paid = sum(l.payments || [], (x: any) => x.amount);
          const days = Math.floor((Date.now() - new Date(l.purchase_order!.date).getTime()) / 864e5);
          return [l.organization, poVal, paid, poVal - paid, Math.round((paid / (poVal || 1)) * 100), days];
        })),

      sheet('Enquiries', ['Date', 'Organisation', 'Contact', 'Product', 'Status', 'Value'],
        enquiries.map((e) => [fmtDate(e.date), e.organization, e.contact_person, prodName(e.product_id),
          e.status, e.quote_value || ''])),

      sheet('Channel Partners', ['Organisation', 'Contact', 'Status', 'Target Sales', 'Deposit', 'Salesperson'],
        channels.map((c) => [c.organization, c.contact_person, c.status, c.target_sales, c.deposit,
          spName(c.salesperson_id)])),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, spReport, entityReport, verticalReport, pp, allQ, allPay, obc, meetings, salespersons, enquiries, channels, industries, regions]);

  const th = "text-left px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border whitespace-nowrap";
  const td2 = "px-3 py-2";

  return (
    <div className="page-column">
      <PageHeader
        title="Reports"
        purpose="Fourteen views of the same business. Exporting takes all of them, one worksheet each."
        exportSheets={exportSheets}
      />
      <HierarchyFilterBar />
      <div className="flex border-b border-border mb-3 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-2 text-[11px] font-medium capitalize border-b-2 whitespace-nowrap transition ${tab === t ? 'text-bss-red border-bss-red font-semibold' : 'text-muted-foreground border-transparent'}`}>{t}</button>
        ))}
      </div>

      <div className="border border-border rounded-lg overflow-x-auto">
        {tab === 'sales' && <Table cols={['Salesperson', 'Leads', 'Quotes', 'Won', 'PO Value', 'Collected', 'Pipeline']} rows={spReport.map((s) => [s.name, s.leads, s.quotes, s.won, fmtCur(s.po), <span className="text-green-600">{fmtCur(s.col)}</span>, fmtCur(s.pipeline)])} />}
        {/* Entity roll-up — every vertical beneath each entity, aggregated automatically */}
        {tab === 'entities' && <Table
          cols={['Entity', 'Verticals', 'Products', 'Leads', 'Won', 'Revenue', 'Collected']}
          rows={[
            ...entityReport.map((e) => [
              <span className="font-bold">{e.name}</span>, e.verticals, e.products, e.leads, e.won,
              <span className="font-bold text-bss-red">{fmtCur(e.revenue)}</span>,
              <span className="text-green-600">{fmtCur(e.collected)}</span>,
            ]),
            [
              <span className="font-extrabold">COMPANY TOTAL</span>,
              sum(entityReport, (e) => e.verticals), sum(entityReport, (e) => e.products),
              sum(entityReport, (e) => e.leads), sum(entityReport, (e) => e.won),
              <span className="font-extrabold text-bss-red">{fmtCur(sum(entityReport, (e) => e.revenue))}</span>,
              <span className="font-extrabold text-green-600">{fmtCur(sum(entityReport, (e) => e.collected))}</span>,
            ],
          ]} />}

        {/* Vertical roll-up — the level targets are actually set at */}
        {tab === 'verticals' && <Table
          cols={['Entity', 'Vertical', 'Products', 'Leads', 'Won', 'Revenue', 'Collected']}
          rows={verticalReport.map((v) => [
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-50 dark:bg-red-950/30 text-bss-red">{v.entity}</span>,
            <span className="font-semibold">{v.name}</span>, v.products, v.leads, v.won,
            <span className="font-bold text-bss-red">{fmtCur(v.revenue)}</span>,
            <span className="text-green-600">{fmtCur(v.collected)}</span>,
          ])} />}

        {tab === 'meetings' && <Table cols={['Type', 'Total', 'Completed', 'Scheduled', 'Completion %']} rows={MEETING_TYPES.map((t) => { const total = meetings.filter((m) => m.meeting_type === t).length; const done = meetings.filter((m) => m.meeting_type === t && m.status === 'Completed').length; return [t, total, done, total - done, `${pct(done, total)}%`]; })} />}
        {tab === 'products' && <Table cols={['Product', 'Entity', 'Vertical', 'Price', 'Leads', 'Sold', 'Revenue', 'Contribution']} rows={pp.map((p: any) => [p.name, <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-50 dark:bg-red-950/30 text-bss-red">{p.entity}</span>, <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-50 dark:bg-purple-950/30 text-purple-600">{p.vertical}</span>, fmtCur(p.price), p.leads, p.qty, <span className="font-bold text-bss-red">{fmtCur(Math.round(p.val))}</span>, `${sum(pp, (x: any) => x.val) ? pct(p.val, sum(pp, (x: any) => x.val)) : 0}%`])} />}
        {tab === 'customers' && <Table cols={['Customer', 'Contact', 'Stage', 'Source', 'Industry', 'Region', 'Since']} rows={leads.map((l) => [l.organization, l.contact_name, <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: STAGE_COLORS[l.stage] + '18', color: STAGE_COLORS[l.stage] }}>{l.stage}</span>, srcName(l.source_id), industries.find((i) => i.id === l.industry_id)?.name || '—', regions.find((r) => r.id === l.region_id)?.name || '—', fmtDate(l.created_at)])} />}
        {tab === 'quotations' && <Table cols={['Date', 'Customer', 'Value', 'Rev', 'Margin', 'Status', 'Person']} rows={allQ.map((q) => [fmtDate(q.date), q.cust, <span className="font-bold">{fmtCur(q.total)}</span>, q.revision, q.margin_percent ? `${q.margin_percent}%` : '—', <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${q.status === 'Accepted' ? 'bg-green-50 text-green-600' : q.status === 'Revised' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'}`}>{q.status}</span>, spName(q.sp)])} />}
        {tab === 'collections' && <Table cols={['Date', 'Customer', 'Amount', 'Type', 'Mode', 'UTR', 'Invoice']} rows={allPay.map((p) => [fmtDate(p.date), p.cust, <span className="font-bold text-green-600">{fmtCur(p.amount)}</span>, p.payment_type, p.payment_mode, p.reference_number || '—', p.invoice_number || '—'])} />}
        {tab === 'outstanding' && <Table cols={['Customer', 'PO Value', 'Paid', 'Balance', 'Ageing', 'Person']} rows={obc.map((o) => [o.cust, fmtCur(o.poVal), <span className="text-green-600">{fmtCur(o.paid)}</span>, <span className="font-bold text-bss-red">{fmtCur(o.bal)}</span>, <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold`} style={{ background: (o.bucket === '0-30' ? '#16a34a' : o.bucket === '31-60' ? '#d97706' : '#DC2626') + '18', color: o.bucket === '0-30' ? '#16a34a' : o.bucket === '31-60' ? '#d97706' : '#DC2626' }}>{o.bucket}</span>, spName(o.sp)])} />}
        {tab === 'bizdev' && <Table cols={['Salesperson', 'New Customers', 'New Biz Value', 'Win Rate']} rows={salespersons.map((sp) => { const my = leads.filter((l) => l.salesperson_id === sp.id); const w = my.filter((l) => ['Order', 'Collection'].includes(l.stage)).length; const lo = my.filter((l) => l.resolution_code?.includes('Lost')).length; return [sp.name, w, fmtCur(sum(my, (l) => l.purchase_order?.value || 0)), `${pct(w, w + lo)}%`]; })} />}
        {tab === 'win_loss' && (() => { const wlLeads = leads.filter((l) => ['Order', 'Collection'].includes(l.stage) || l.resolution_code?.includes('Lost')); return <Table cols={['Customer', 'Stage', 'Resolution', 'Result', 'Value', 'Salesperson', 'Duration']} onRowClick={(i) => navigate(`/crm/${wlLeads[i]?.id}`)} rows={wlLeads.map((l) => { const won = ['Order', 'Collection'].includes(l.stage); const days = Math.floor((Date.now() - new Date(l.created_at).getTime()) / 864e5); return [l.organization, <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: (won ? '#16a34a' : '#DC2626') + '18', color: won ? '#16a34a' : '#DC2626' }}>{l.stage}</span>, l.resolution_code || '—', <span className={`font-bold ${won ? 'text-green-600' : 'text-bss-red'}`}>{won ? 'Won' : 'Lost'}</span>, fmtCur(l.purchase_order?.value || sum(l.quotations || [], (q) => q.total || 0)), spName(l.salesperson_id), `${days}d`]; })} />; })()}
        {tab === 'finance' && (() => { const finLeads = leads.filter((l) => l.purchase_order); return <Table cols={['Customer', 'PO Value', 'Collected', 'Outstanding', 'Recovery %', 'Ageing']} onRowClick={(i) => navigate(`/crm/${finLeads[i]?.id}?tab=outstanding`)} rows={finLeads.map((l) => { const poVal = l.purchase_order!.value; const paid = sum(l.payments || [], (p) => p.amount); const bal = poVal - paid; const days = Math.floor((Date.now() - new Date(l.purchase_order!.date).getTime()) / 864e5); return [l.organization, fmtCur(poVal), <span className="text-green-600 font-bold">{fmtCur(paid)}</span>, <span className="text-bss-red font-bold">{fmtCur(bal)}</span>, `${Math.round((paid / (poVal || 1)) * 100)}%`, `${days}d`]; })} />; })()}
        {tab === 'enquiries' && <Table cols={['Date', 'Organization', 'Contact', 'Product', 'Status', 'Value']} rows={enquiries.map((e) => [fmtDate(e.date), e.organization, e.contact_person, prodName(e.product_id), <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${e.status.includes('Hot') ? 'bg-red-50 text-bss-red' : e.status === 'Lost' ? 'bg-gray-100 text-foreground' : 'bg-amber-50 text-amber-600'}`}>{e.status}</span>, e.quote_value ? fmtCur(e.quote_value) : '—'])} />}
        {tab === 'channel' && <Table cols={['Organization', 'Contact', 'Status', 'Target Sales', 'Deposit', 'Person']} rows={channels.map((c) => [c.organization, c.contact_person, <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${['Contract Signed', 'Active'].includes(c.status) ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'}`}>{c.status}</span>, fmtCur(c.target_sales), fmtCur(c.deposit), spName(c.salesperson_id)])} />}
      </div>
    </div>
  );
}

function Table({ cols, rows, onRowClick }: { cols: string[]; rows: React.ReactNode[][]; onRowClick?: (i: number) => void }) {
  return (
    <table className="w-full text-xs">
      <thead><tr className="bg-muted/30">{cols.map((c) => <th key={c} className="text-left px-3 py-2.5 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border whitespace-nowrap">{c}</th>)}</tr></thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={cols.length} className="px-3 py-8 text-center text-muted-foreground">No Data</td></tr>}
        {rows.map((row, i) => <tr key={i} className={`border-b border-border/50 hover:bg-muted/20 ${onRowClick ? 'cursor-pointer' : ''}`} onClick={() => onRowClick?.(i)}>{row.map((cell, j) => <td key={j} className="px-3 py-2">{cell}</td>)}</tr>)}
      </tbody>
    </table>
  );
}
