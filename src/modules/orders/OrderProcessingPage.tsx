import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { PageHeader, Card, EmptyState } from '@/components/shared/Page';
import { fmtCur, fmtDate, sum } from '@/utils';
import { ChevronRight } from 'lucide-react';

/**
 * Order Processing — one flow, five stages.
 *
 * Quotation → Purchase Order → Sales Order → Dispatch → Completion.
 * The page opens on the stage that needs attention and shows only that
 * stage's orders; the others stay collapsed to their headline numbers.
 */

type StageKey = 'quote' | 'po' | 'so' | 'dispatch' | 'done';

interface Row {
  leadId: string;
  customer: string;
  ref: string;
  date: string;
  value: number;
  status: string;
}

const DISPATCH_STATUSES = ['Dispatch Ready', 'Dispatched', 'Delivered'];
const DONE_STATUSES = ['Installed', 'Completed'];

export function OrderProcessingPage() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const { leads } = useDataStore();
  useEffect(() => { setActiveModule('order processing'); }, [setActiveModule]);

  const stages = useMemo(() => {
    const quote: Row[] = [];
    const po: Row[] = [];
    const so: Row[] = [];
    const dispatch: Row[] = [];
    const done: Row[] = [];

    leads.forEach((l) => {
      const s = l.sales_order;
      const p = l.purchase_order;

      if (s) {
        const row: Row = {
          leadId: l.id, customer: l.organization, ref: s.so_number,
          date: s.date, value: s.value || 0, status: s.status || 'Production',
        };
        if (DONE_STATUSES.includes(row.status)) done.push(row);
        else if (DISPATCH_STATUSES.includes(row.status)) dispatch.push(row);
        else so.push(row);
        return;
      }

      if (p) {
        po.push({
          leadId: l.id, customer: l.organization, ref: p.po_number,
          date: p.date, value: p.value || 0, status: 'Awaiting sales order',
        });
        return;
      }

      // Open quotations — the earliest point in the flow.
      const open = (l.quotations || []).filter((q) => q.status !== 'Rejected' && q.status !== 'Expired');
      if (open.length) {
        const latest = open[open.length - 1];
        quote.push({
          leadId: l.id, customer: l.organization, ref: latest.quotation_number,
          date: latest.date, value: latest.total || 0, status: latest.status || 'Sent',
        });
      }
    });

    const byDate = (a: Row, b: Row) => (b.date || '').localeCompare(a.date || '');
    return {
      quote: quote.sort(byDate),
      po: po.sort(byDate),
      so: so.sort(byDate),
      dispatch: dispatch.sort(byDate),
      done: done.sort(byDate),
    } as Record<StageKey, Row[]>;
  }, [leads]);

  const STAGES: { key: StageKey; label: string; question: string; next: string }[] = [
    { key: 'quote', label: 'Quotation', question: 'What have we offered that is still open?', next: 'Convert to a purchase order' },
    { key: 'po', label: 'Purchase Order', question: 'What has the customer confirmed?', next: 'Raise the sales order' },
    { key: 'so', label: 'Sales Order', question: 'What is in production?', next: 'Mark dispatch ready' },
    { key: 'dispatch', label: 'Dispatch', question: 'What is on its way?', next: 'Confirm delivery' },
    { key: 'done', label: 'Completion', question: 'What is finished?', next: 'Collect the balance' },
  ];

  // Open on the first stage that has work waiting.
  const firstBusy = STAGES.find((s) => stages[s.key].length > 0)?.key || 'quote';
  const [open, setOpen] = useState<StageKey>(firstBusy);
  const activeStage = STAGES.find((s) => s.key === open)!;
  const rows = stages[open];

  /** Every stage of the flow, each as its own worksheet — so an export is
   *  the whole pipeline, not just the stage that happened to be open. */
  const exportPages = useMemo(() => STAGES.map((st) => ({
    name: st.label,
    sections: [
      {
        title: st.label,
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'ref', label: 'Reference' },
          { key: 'customer', label: 'Customer' },
          { key: 'value', label: 'Value' },
          { key: 'status', label: 'Status' },
        ],
        rows: (stages[st.key] || []).map((r: any) => ({
          date: r.date, ref: r.ref, customer: r.customer,
          value: r.value, status: r.status,
        })),
      },
    ],
  })), [stages]);


  return (
    <div className="page-column">
      <PageHeader
        title="Order Processing"
        purpose="Every order, from the quote that started it to the day it completes."
        exportPages={exportPages}
      />

      {/* The flow — click a stage to work on it */}
      <div className="flex flex-wrap items-stretch gap-1.5 mb-5">
        {STAGES.map((s, i) => {
          const list = stages[s.key];
          const isOpen = open === s.key;
          return (
            <div key={s.key} className="flex items-stretch gap-1.5">
              <button
                onClick={() => setOpen(s.key)}
                className={`text-left rounded-lg border px-3.5 py-2.5 min-w-[132px] transition-colors ${
                  isOpen
                    ? 'border-bss-red/40 bg-bss-red/5'
                    : 'border-ink-soft bg-card hover:border-gray-300 dark:hover:border-gray-700'
                }`}
              >
                <div className={`text-[10.5px] uppercase tracking-wider font-medium ${isOpen ? 'text-bss-red' : 'text-muted-foreground'}`}>
                  {s.label}
                </div>
                <div className="text-[20px] font-bold leading-tight mt-0.5 tabular-nums">{list.length}</div>
                <div className="text-[10.5px] text-muted-foreground tabular-nums">
                  {fmtCur(sum(list, (r) => r.value))}
                </div>
              </button>
              {i < STAGES.length - 1 && (
                <div className="flex items-center">
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Card title={activeStage.label} subtitle={activeStage.question} padded={false}>
        {rows.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title={`Nothing At ${activeStage.label} Right Now`}
              hint="Orders appear here as they reach this stage."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted-foreground border-b-2 border-ink-soft">
                  <th className="font-bold px-5 py-3">Date</th>
                  <th className="font-bold px-5 py-3">Reference</th>
                  <th className="font-bold px-5 py-3">Customer</th>
                  <th className="font-bold px-5 py-3 text-right">Value</th>
                  <th className="font-bold px-5 py-3">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={`${r.leadId}-${r.ref}`}
                    onClick={() => navigate(`/crm/${r.leadId}?tab=orders`)}
                    className="border-t border-ink-soft/60 hover:bg-muted/30 cursor-pointer"
                  >
                    <td className="px-5 py-2.5 text-muted-foreground whitespace-nowrap">{fmtDate(r.date)}</td>
                    <td className="px-5 py-2.5 font-mono text-[11px]">{r.ref}</td>
                    <td className="px-5 py-2.5 font-medium">{r.customer}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">{fmtCur(r.value)}</td>
                    <td className="px-5 py-2.5 text-muted-foreground">{r.status}</td>
                    <td className="px-5 py-2.5 text-right">
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground inline" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-5 py-4 border-t-2 border-ink-soft text-[11.5px] text-muted-foreground">
              Next step · {activeStage.next}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
