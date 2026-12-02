import { useEffect, useMemo, useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate } from '@/utils';
import { toast } from 'sonner';
import type { TargetPlan, TargetPeriod } from '@/types';
import {
  findExistingPlan, emptyPlan, impliedPlanFor, planIsEmpty,
  promisedForOccurrence, periodSupportsGrowth, promisedAs,
  computeActuals, primaryVerticalId,
} from '@/services/targetEngine';
import {
  WizardRail, WizardStep, WizardNav, WizardLayout, SummaryCard, SummaryRow, SummaryTotal,
} from '@/components/shared/Wizard';
import { inp, lbl } from './shared';
import { ChevronRight } from 'lucide-react';

/**
 * SET TARGETS — one question at a time.
 *
 * The old screen put every entity, every vertical and all four target types
 * on one page. This walks the same configuration instead:
 *
 *   Quotations → Purchase Orders → Sales → Collection → Review → Save
 *
 * and hands the user straight back to the planning list so they can start
 * the next vertical. Nothing was removed — Grow %, the automatic totals and
 * the other-period restatement are all still here, each in the step it
 * belongs to.
 */

type StepKey = 'quotes' | 'purchase_orders' | 'sales' | 'collection' | 'review';

const STEPS: Array<{ key: StepKey; label: string; title: string; question: string }> = [
  {
    key: 'quotes', label: 'Quotations', title: 'Quotation Targets',
    question: 'How much do you promise to quote, and across how many quotations?',
  },
  {
    key: 'purchase_orders', label: 'Purchase Orders', title: 'Purchase Order Targets',
    question: 'How much of that do you expect to come back as purchase orders?',
  },
  {
    key: 'sales', label: 'Sales', title: 'Sales Targets',
    question: 'What are you promising to sell in this period?',
  },
  {
    key: 'collection', label: 'Collection', title: 'Collection Target',
    question: 'How much do you promise to collect in this period?',
  },
  {
    key: 'review', label: 'Review', title: 'Review And Save',
    question: 'This is what you are promising. Save it and move on to the next vertical.',
  },
];

export function TargetWizard({
  entityId, verticalId, period, startDate, endDate, onSaved, onExit,
}: {
  entityId: string;
  verticalId: string;
  period: TargetPeriod;
  startDate: string;
  endDate: string;
  /** `next` is true when the user asked to plan another vertical straight away. */
  onSaved: (next: boolean) => void;
  onExit: () => void;
}) {
  const store = useDataStore();
  const { targets, saveTargetPlan } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];

  const entityName = entities.find((e) => e.id === entityId)?.name || '';
  const verticalName = verticals.find((v) => v.id === verticalId)?.name || '';

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<TargetPlan | null>(null);
  const [showGrowth, setShowGrowth] = useState(false);

  /**
   * A vertical has one target. Whichever period is on screen, the form shows
   * what that target implies for it — editing re-anchors the target to the
   * period being shown. Exactly as before; only the layout has changed.
   */
  useEffect(() => {
    const found = findExistingPlan(targets, entityId, verticalId);
    setDraft(found
      ? impliedPlanFor(found, period, startDate, endDate)
      : emptyPlan(entityId, verticalId, period, startDate));
    setStep(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId, verticalId, period, startDate, endDate]);

  const setField = (k: keyof TargetPlan, v: number) =>
    setDraft((d) => (d ? { ...d, [k]: v } : d));

  const promised = useMemo(() => (draft ? promisedForOccurrence(draft, 0) : null), [draft]);

  /**
   * What this vertical has actually done in the same window. Shown only on the
   * review step, so the planning steps stay to one question each — the full
   * promised-versus-actual comparison lives in Performance.
   */
  const actual = useMemo(() => {
    const scoped = store.leads.filter((l) => primaryVerticalId(l, store.products) === verticalId);
    return computeActuals(scoped, startDate, endDate, store.paymentTerms || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.leads, store.products, store.paymentTerms, verticalId, startDate, endDate]);

  if (!draft || !promised) return null;

  const current = STEPS[step];
  const unit = period.replace('ly', '').toLowerCase();
  /** The same unit as a label — 'Month', 'Week' — for headings and buttons. */
  const Unit = unit.charAt(0).toUpperCase() + unit.slice(1);

  function save(andNext: boolean) {
    if (!draft) return;
    if (planIsEmpty(draft)) {
      toast.error('Nothing planned yet — put a number into at least one step.');
      return;
    }
    saveTargetPlan({ ...draft, start_date: startDate, end_date: endDate });
    toast.success(`${period} plan saved — ${entityName} › ${verticalName}`);
    onSaved(andNext);
  }

  const rail = STEPS.map((s, i) => ({
    key: s.key,
    label: s.label,
    done: i < step,
  }));

  /** The plan as it stands, beside the step being answered. */
  const summary = (
    <SummaryCard
      title="This Vertical's Plan"
      note="Every figure updates as you type. Nothing is saved until the last step."
    >
      <SummaryRow
        label="Quotations" current={step === 0}
        value={fmtCur(promised.total.quote_total)} empty={!promised.total.quote_total}
        sub={promised.total.quote_count ? `${promised.total.quote_count} quotations` : 'Not planned yet'}
      />
      <SummaryRow
        label="Purchase Orders" current={step === 1}
        value={fmtCur(promised.total.po_total)} empty={!promised.total.po_total}
        sub={promised.total.po_count ? `${promised.total.po_count} purchase orders` : 'Not planned yet'}
      />
      <SummaryRow
        label="Sales" current={step === 2}
        value={fmtCur(promised.total.sales_value)} empty={!promised.total.sales_value}
        sub={promised.total.sales_qty ? `${promised.total.sales_qty} quantity` : 'Not planned yet'}
      />
      <SummaryRow
        label="Collection" current={step === 3}
        value={fmtCur(promised.total.collection_value)} empty={!promised.total.collection_value}
        sub={promised.total.collection_value ? 'Promised for this period' : 'Not planned yet'}
      />
      <SummaryTotal label="Total Promised" value={fmtCur(
        promised.total.quote_total + promised.total.po_total
        + promised.total.sales_value + promised.total.collection_value,
      )} />
    </SummaryCard>
  );

  return (
    <div>
      {/* Where you are — entity, vertical and period, stated once. */}
      <div className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground mb-4 flex-wrap">
        <span className="font-medium text-foreground">{entityName}</span>
        <ChevronRight className="w-3 h-3" />
        <span className="font-medium text-foreground">{verticalName}</span>
        <span>·</span>
        <span>{period}</span>
        <span>·</span>
        <span>{fmtDate(startDate)} → {fmtDate(endDate)}</span>
      </div>

      <WizardRail steps={rail} current={step} onJump={(i) => setStep(i)} />

      <WizardLayout aside={current.key === 'review' ? undefined : summary}>
      <WizardStep title={current.title} question={current.question}>
        {current.key === 'quotes' && (
          <SegmentPair
            newFields={
              <TwoNumbers
                a={{ label: 'Average Quote Value (₹)', value: draft.new_avg_quote_value, on: (v) => setField('new_avg_quote_value', v) }}
                b={{ label: 'Expected Number Of Quotes', value: draft.new_quote_count, on: (v) => setField('new_quote_count', v) }}
                total={{ label: 'Promised Quote Value', value: fmtCur(promised.new.quote_total), formula: 'Average × Number Of Quotes' }}
              />
            }
            existingFields={
              <TwoNumbers
                a={{ label: 'Average Quote Value (₹)', value: draft.exist_avg_quote_value, on: (v) => setField('exist_avg_quote_value', v) }}
                b={{ label: 'Expected Number Of Quotes', value: draft.exist_quote_count, on: (v) => setField('exist_quote_count', v) }}
                total={{ label: 'Promised Quote Value', value: fmtCur(promised.existing.quote_total), formula: 'Average × Number Of Quotes' }}
              />
            }
            footer={`Total Promised Quotation Value — ${fmtCur(promised.total.quote_total)}`}
          />
        )}

        {current.key === 'purchase_orders' && (
          <SegmentPair
            newFields={
              <TwoNumbers
                a={{ label: 'Average PO Value (₹)', value: draft.new_avg_po_value, on: (v) => setField('new_avg_po_value', v) }}
                b={{ label: 'Expected Number Of POs', value: draft.new_po_count, on: (v) => setField('new_po_count', v) }}
                total={{ label: 'Promised PO Value', value: fmtCur(promised.new.po_total), formula: 'Average × Number Of POs' }}
              />
            }
            existingFields={
              <TwoNumbers
                a={{ label: 'Average PO Value (₹)', value: draft.exist_avg_po_value, on: (v) => setField('exist_avg_po_value', v) }}
                b={{ label: 'Expected Number Of POs', value: draft.exist_po_count, on: (v) => setField('exist_po_count', v) }}
                total={{ label: 'Promised PO Value', value: fmtCur(promised.existing.po_total), formula: 'Average × Number Of POs' }}
              />
            }
            footer={`Total Promised Purchase Order Value — ${fmtCur(promised.total.po_total)}`}
          />
        )}

        {current.key === 'sales' && (
          <SegmentPair
            newFields={
              <TwoNumbers
                a={{ label: 'Target Sales Value (₹)', value: draft.new_sales_value, on: (v) => setField('new_sales_value', v) }}
                b={{ label: 'Target Sales Quantity', value: draft.new_sales_qty, on: (v) => setField('new_sales_qty', v) }}
              />
            }
            existingFields={
              <TwoNumbers
                a={{ label: 'Target Sales Value (₹)', value: draft.exist_sales_value, on: (v) => setField('exist_sales_value', v) }}
                b={{ label: 'Target Sales Quantity', value: draft.exist_sales_qty, on: (v) => setField('exist_sales_qty', v) }}
              />
            }
            footer={`Total Promised Sales — ${fmtCur(promised.total.sales_value)} · ${promised.total.sales_qty} qty`}
          />
        )}

        {current.key === 'collection' && (
          <SegmentPair
            newFields={
              <div>
                <label className={lbl}>Target Collection Amount (₹)</label>
                <NumberInput value={draft.new_collection_value} on={(v) => setField('new_collection_value', v)} />
              </div>
            }
            existingFields={
              <div>
                <label className={lbl}>Target Collection Amount (₹)</label>
                <NumberInput value={draft.exist_collection_value} on={(v) => setField('exist_collection_value', v)} />
              </div>
            }
            footer={`Total Promised Collection — ${fmtCur(promised.total.collection_value)}`}
          />
        )}

        {current.key === 'review' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-ink-soft divide-y divide-gray-100 dark:divide-gray-800/60">
              <ReviewRow label="Quotations" value={fmtCur(promised.total.quote_total)} sub={`${promised.total.quote_count} quotations`}
                actual={`${fmtCur(actual.total.quote_value)} so far`} onEdit={() => setStep(0)} />
              <ReviewRow label="Purchase Orders" value={fmtCur(promised.total.po_total)} sub={`${promised.total.po_count} POs`}
                actual={`${fmtCur(actual.total.po_value)} so far`} onEdit={() => setStep(1)} />
              <ReviewRow label="Sales" value={fmtCur(promised.total.sales_value)} sub={`${promised.total.sales_qty} qty`}
                actual={`${fmtCur(actual.total.sales_value)} so far`} onEdit={() => setStep(2)} />
              <ReviewRow label="Collection" value={fmtCur(promised.total.collection_value)}
                actual={`${fmtCur(actual.total.collection_value)} so far`} onEdit={() => setStep(3)} />
            </div>
            <p className="text-[11px] text-muted-foreground">
              "So far" is what this vertical has actually done in the same window, taken automatically from the
              Quotation, Purchase Order, Sales Order and Collection modules. The full comparison is in Performance.
            </p>

            {/* Growth is what makes every other period differ. It is not part of
                the four questions above, so it stays folded away until wanted. */}
            {periodSupportsGrowth(period) && (
              <div>
                <button
                  onClick={() => setShowGrowth((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showGrowth ? 'rotate-90' : ''}`} />
                  Grow This Target Each {Unit}{draft.grow_pct ? ` — Currently ${draft.grow_pct}%` : ''}
                </button>
                {showGrowth && (
                  <div className="mt-3 pl-5">
                    <label className={lbl}>Grow % Per {Unit}</label>
                    <input
                      type="number"
                      value={draft.grow_pct || ''}
                      placeholder="0"
                      onChange={(e) => setField('grow_pct', Number(e.target.value))}
                      className={`w-32 ${inp}`}
                    />
                    <p className="text-[11px] text-muted-foreground mt-2 max-w-[420px]">
                      At 0% every {unit} carries the same number. Set 20% and each {unit} is 20% above
                      the one before — and a quarter becomes its three months added together.
                    </p>
                    <OtherPeriods plan={draft} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </WizardStep>
      </WizardLayout>

      <WizardNav
        onBack={step === 0 ? onExit : () => setStep((s) => s - 1)}
        backLabel={step === 0 ? 'Choose Another Vertical' : 'Back'}
        onNext={step < STEPS.length - 1 ? () => setStep((s) => s + 1) : undefined}
        hint={step < STEPS.length - 1 ? 'Leave a step blank if you are not planning it.' : undefined}
        extra={step === STEPS.length - 1 ? (
          <>
            <button
              onClick={() => save(false)}
              className="px-3.5 py-1.5 rounded-md text-[11.5px] font-medium border border-ink-soft hover:bg-muted transition-colors"
            >
              Save &amp; Finish
            </button>
            <button
              onClick={() => save(true)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
            >
              Save &amp; Plan Next Vertical
            </button>
          </>
        ) : undefined}
      />
    </div>
  );
}

// ─── Step furniture ──────────────────────────────────────────

/**
 * New and existing customers are planned separately — that separation is the
 * business rule, so it is the shape of every step.
 */
function SegmentPair({
  newFields, existingFields, footer,
}: { newFields: React.ReactNode; existingFields: React.ReactNode; footer: string }) {
  return (
    <div className="space-y-4">
      <Segment title="New Customers">{newFields}</Segment>
      <Segment title="Existing Customers">{existingFields}</Segment>
      <div className="text-[12px] font-medium pt-1">{footer}</div>
    </div>
  );
}

function Segment({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="eyebrow mb-3">{title}</div>
      {children}
    </div>
  );
}

function NumberInput({ value, on }: { value: number; on: (v: number) => void }) {
  return (
    <input
      type="number"
      value={value || ''}
      placeholder="0"
      onChange={(e) => on(Number(e.target.value))}
      className={inp}
    />
  );
}

/** Two inputs and, where the business calculates one, the total they produce. */
function TwoNumbers({
  a, b, total,
}: {
  a: { label: string; value: number; on: (v: number) => void };
  b: { label: string; value: number; on: (v: number) => void };
  total?: { label: string; value: string; formula: string };
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div><label className={lbl}>{a.label}</label><NumberInput value={a.value} on={a.on} /></div>
      <div><label className={lbl}>{b.label}</label><NumberInput value={b.value} on={b.on} /></div>
      {total && (
        <div>
          <div className={lbl}>{total.label}</div>
          <div className="text-[17px] font-bold tabular-nums leading-tight mt-1">{total.value}</div>
          <div className="text-[10px] text-muted-foreground mt-0.5">{total.formula}</div>
        </div>
      )}
    </div>
  );
}

function ReviewRow({
  label, value, sub, actual, onEdit,
}: { label: string; value: string; sub?: string; actual?: string; onEdit: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="text-[12.5px] font-medium">{label}</div>
        {sub && <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>}
      </div>
      <div className="text-right">
        <div className="text-[13px] font-semibold tabular-nums">{value}</div>
        {actual && <div className="text-[11px] text-muted-foreground tabular-nums mt-0.5">{actual}</div>}
      </div>
      <button onClick={onEdit} className="text-[11.5px] text-muted-foreground hover:text-foreground transition-colors">
        Change
      </button>
    </div>
  );
}

const ALL_PERIODS: TargetPeriod[] = ['Weekly', 'Monthly', 'Quarterly', 'Yearly'];

/** The same target restated in every other unit — nothing extra to enter. */
function OtherPeriods({ plan }: { plan: TargetPlan }) {
  return (
    <div className="mt-4">
      <div className="eyebrow mb-3">
        The Same Target, Other Periods
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {ALL_PERIODS.map((p) => {
          const t = promisedAs(plan, p).total;
          return (
            <div key={p}>
              <div className="text-[11px] text-muted-foreground">
                {p}{p === plan.period && <span className="text-bss-red"> · entered</span>}
              </div>
              <div className="text-[12.5px] font-semibold tabular-nums">{fmtCur(t.quote_total)}</div>
            </div>
          );
        })}
      </div>
      <p className="text-[10.5px] text-muted-foreground mt-2">
        Quotation value shown. Switching the period restates this target — it never becomes a second one.
      </p>
    </div>
  );
}
