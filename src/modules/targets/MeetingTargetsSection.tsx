import { useState, useEffect, useMemo } from 'react';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate } from '@/utils';
import { toast } from 'sonner';
import type { ActivityTargetPlan } from '@/types';
import { periodSupportsGrowth } from '@/services/targetEngine';
import {
  promisedActivityForOccurrence, computeActivityActuals, newCustomerRows,
  existingCustomerRows, findActivityPlan, emptyActivityPlan,
  activityPlanIsEmpty, buildActivityRollup,
  forecastCustomerFunnel, forecastChannelFunnel,
  type ActivityComparison, type Funnel,
} from '@/services/activityEngine';
import { primaryVerticalId } from '@/services/targetEngine';
import { inp, lbl, type PeriodContext } from './shared';
import {
  WizardRail, WizardStep, WizardNav, WizardLayout, SummaryCard, SummaryRow, SummaryTotal,
} from '@/components/shared/Wizard';
import {
  Building2, Layers, ChevronRight, Users, Handshake,
  Phone, Mail, CalendarCheck, Trash2,
} from 'lucide-react';

/**
 * MEETINGS — a section of Set Targets, planned one step at a time.
 *
 *   New Customers → Existing Customers → Review → Save & Plan Next Vertical
 *
 * The entity and vertical are chosen on the planning screen before this
 * opens, exactly as Sales Totality does it. Only targets are configured
 * here; every actual figure is read from logged meetings, calls, emails and
 * channel partner records.
 */

type StepKey = 'new' | 'existing' | 'review';

const STEPS: Array<{ key: StepKey; label: string; title: string; question: string }> = [
  {
    key: 'new', label: 'New Customers', title: 'New Customer Activity',
    question: 'How many meetings, calls and emails do you promise with customers you have not sold to yet?',
  },
  {
    key: 'existing', label: 'Existing Customers', title: 'Existing Customer Activity',
    question: 'And how many with customers who have already placed a purchase order?',
  },
  {
    key: 'review', label: 'Review', title: 'Review And Save',
    question: 'This is what you are promising. Save it and move on to the next vertical.',
  },
];

const NEW_FIELDS: Array<{ key: keyof ActivityTargetPlan; label: string; icon: React.ElementType }> = [
  { key: 'new_meetings', label: 'Meetings', icon: CalendarCheck },
  { key: 'new_calls', label: 'Phone Calls', icon: Phone },
  { key: 'new_emails', label: 'Emails', icon: Mail },
];

const EXISTING_FIELDS: Array<{ key: keyof ActivityTargetPlan; label: string; icon: React.ElementType }> = [
  { key: 'existing_meetings', label: 'Meetings', icon: CalendarCheck },
  { key: 'existing_calls', label: 'Phone Calls', icon: Phone },
  { key: 'existing_emails', label: 'Emails', icon: Mail },
];

export function MeetingWizard({
  entityId, verticalId, period, startDate, endDate, onSaved, onExit,
}: PeriodContext & {
  entityId: string;
  verticalId: string;
  onSaved: (next: boolean) => void;
  onExit: () => void;
}) {
  const store = useDataStore();
  const { leads, meetings, channels, callLogs, correspondence, saveActivityPlan } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];
  const plans = store.activityTargets || [];

  const entityName = entities.find((e) => e.id === entityId)?.name || '';
  const verticalName = verticals.find((v) => v.id === verticalId)?.name || '';

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ActivityTargetPlan | null>(null);
  const [showGrowth, setShowGrowth] = useState(false);

  useEffect(() => {
    const found = findActivityPlan(plans, entityId, verticalId);
    setDraft(found ? { ...found } : emptyActivityPlan(entityId, verticalId, period, startDate));
    setStep(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId, verticalId, period]);

  useEffect(() => {
    setDraft((d) => d ? { ...d, start_date: startDate, end_date: endDate } : d);
  }, [startDate, endDate]);

  const setField = (k: keyof ActivityTargetPlan, v: number) =>
    setDraft((d) => d ? { ...d, [k]: v } : d);

  // ─── Live actuals for this vertical ───────────────────────
  const verticalData = useMemo(() => {
    const vLeads = leads.filter((l) => primaryVerticalId(l, products) === verticalId);
    const leadIds = new Set(vLeads.map((l) => l.id));
    return {
      leads: vLeads,
      meetings: meetings.filter((m) =>
        (m.lead_id && leadIds.has(m.lead_id)) ||
        vLeads.some((l) => l.organization.trim().toLowerCase() === (m.customer_name || '').trim().toLowerCase())),
      callLogs: (callLogs || []).filter((c: any) => c.lead_id && leadIds.has(c.lead_id)),
      correspondence: (correspondence || []).filter((c: any) => c.lead_id && leadIds.has(c.lead_id)),
      channels: channels.filter((c) => (c.product_ids || []).some((pid) => {
        const p = products.find((x) => x.id === pid);
        return p?.vertical_id === verticalId;
      })),
    };
  }, [leads, meetings, callLogs, correspondence, channels, products, verticalId]);

  const actual = useMemo(
    () => computeActivityActuals(verticalData, startDate, endDate),
    [verticalData, startDate, endDate],
  );
  const promised = useMemo(() => draft ? promisedActivityForOccurrence(draft, 0) : null, [draft]);

  if (!draft || !promised) return null;

  const current = STEPS[step];
  const unit = period.replace('ly', '').toLowerCase();

  const newTotal = promised.new_meetings + promised.new_calls + promised.new_emails;
  const existingTotal = promised.existing_meetings + promised.existing_calls + promised.existing_emails;

  function save(andNext: boolean) {
    if (!draft) return;
    if (activityPlanIsEmpty(draft)) {
      toast.error('Nothing planned yet — put a number into at least one step.');
      return;
    }
    saveActivityPlan({ ...draft, start_date: startDate, end_date: endDate });
    toast.success(`${period} activity plan saved — ${entityName} › ${verticalName}`);
    onSaved(andNext);
  }

  const rail = STEPS.map((s, i) => ({ key: s.key, label: s.label, done: i < step }));

  const summary = (
    <SummaryCard
      title="This Vertical's Activity"
      note="Every figure updates as you type. Nothing is saved until the last step."
    >
      <SummaryRow
        label="New Customers" current={step === 0}
        value={String(newTotal)} empty={!newTotal}
        sub={newTotal
          ? `${promised.new_meetings} meetings · ${promised.new_calls} calls · ${promised.new_emails} emails`
          : 'Not planned yet'}
      />
      <SummaryRow
        label="Existing Customers" current={step === 1}
        value={String(existingTotal)} empty={!existingTotal}
        sub={existingTotal
          ? `${promised.existing_meetings} meetings · ${promised.existing_calls} calls · ${promised.existing_emails} emails`
          : 'Not planned yet'}
      />
      <SummaryTotal label="Total Activities" value={String(newTotal + existingTotal)} />
    </SummaryCard>
  );

  return (
    <div>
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
          {current.key === 'new' && (
            <ActivityFields fields={NEW_FIELDS} draft={draft} setField={setField} />
          )}

          {current.key === 'existing' && (
            <ActivityFields fields={EXISTING_FIELDS} draft={draft} setField={setField} />
          )}

          {current.key === 'review' && (
            <div className="space-y-5">
              <ComparisonTable title="New Customers" rows={newCustomerRows(promised, actual)} onEdit={() => setStep(0)} />
              <ComparisonTable title="Existing Customers" rows={existingCustomerRows(promised, actual)} onEdit={() => setStep(1)} />

              <p className="text-[11px] text-muted-foreground">
                Actuals come from completed meetings, logged phone calls and sent emails. An organisation
                counts as existing once it has placed a purchase order.
              </p>

              {/* Growth is what makes every other period differ, so it stays
                  folded away until it is wanted. */}
              {periodSupportsGrowth(period) && (
                <div>
                  <button
                    onClick={() => setShowGrowth((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showGrowth ? 'rotate-90' : ''}`} />
                    Grow This Activity Each {unit.charAt(0).toUpperCase() + unit.slice(1)}
                    {draft.customer_grow_pct ? ` — Currently ${draft.customer_grow_pct}%` : ''}
                  </button>
                  {showGrowth && (
                    <div className="mt-3 pl-5">
                      <label className={lbl}>Growth % Per {unit.charAt(0).toUpperCase() + unit.slice(1)}</label>
                      <input
                        type="number"
                        value={draft.customer_grow_pct || ''}
                        placeholder="0"
                        onChange={(e) => setField('customer_grow_pct', Number(e.target.value))}
                        className={`w-32 ${inp}`}
                      />
                      <p className="text-[11px] text-muted-foreground mt-2 max-w-[460px]">
                        Applies only to new and existing customer activity. Channel partner targets have
                        their own grow number and are unaffected.
                      </p>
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

/** The three activity numbers of one customer segment. */
function ActivityFields({ fields, draft, setField }: {
  fields: Array<{ key: keyof ActivityTargetPlan; label: string; icon: React.ElementType }>;
  draft: ActivityTargetPlan;
  setField: (k: keyof ActivityTargetPlan, v: number) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-[620px]">
      {fields.map((f) => {
        const Icon = f.icon;
        return (
          <div key={String(f.key)}>
            <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-semibold mb-1">
              <Icon className="w-3 h-3" /> Target {f.label}
            </label>
            <input
              type="number"
              value={(draft[f.key] as number) || ''}
              placeholder="0"
              onChange={(e) => setField(f.key, Number(e.target.value))}
              className={inp}
            />
          </div>
        );
      })}
    </div>
  );
}

/** Promised against actual for one segment, on the review step. */
function ComparisonTable({ title, rows, onEdit }: {
  title: string; rows: ActivityComparison[]; onEdit: () => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-2">
        <h3 className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">{title}</h3>
        <button onClick={onEdit} className="text-[11.5px] text-muted-foreground hover:text-foreground transition-colors">
          Change
        </button>
      </div>
      <div className="rounded-lg border border-ink-soft overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="text-[10.5px] uppercase tracking-wider text-muted-foreground">
              {['Metric', 'Target', 'Actual', 'Variance', 'Achievement'].map((h, i) => (
                <th key={h} className={`font-medium px-4 py-2 whitespace-nowrap ${i === 0 ? 'text-left' : 'text-right'}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const good = r.variance >= 0;
              return (
                <tr key={String(r.key)} className="border-t border-ink-soft/60">
                  <td className="px-4 py-2 font-medium">{r.label}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{r.promised}</td>
                  <td className="px-4 py-2 text-right tabular-nums font-semibold">{r.actual}</td>
                  <td className={`px-4 py-2 text-right tabular-nums font-semibold ${good ? 'text-green-600 dark:text-green-400' : 'text-bss-red'}`}>
                    {r.variance < 0 ? `(${Math.abs(r.variance)})` : r.variance}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{r.achievement}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Roll-up and forecast ────────────────────────────────────

/**
 * What every vertical planned, added up. Shown on the planning screen rather
 * than inside the wizard, so a step stays one question.
 */
export function MeetingRollup({ period, startDate, endDate }: PeriodContext) {
  const store = useDataStore();
  const { leads, meetings, channels, callLogs, correspondence, removeActivityPlan } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];
  const plans = store.activityTargets || [];

  const periodPlans = useMemo(() => plans.filter((p) => p.period === period), [plans, period]);

  const rollup = useMemo(() => buildActivityRollup({
    entities, verticals, products, leads, meetings, channels,
    callLogs: (callLogs || []) as any,
    correspondence: (correspondence || []) as any,
    plans: periodPlans, from: startDate, to: endDate,
  }), [entities, verticals, products, leads, meetings, channels, callLogs, correspondence, periodPlans, startDate, endDate]);

  const customerFunnel = useMemo(() => forecastCustomerFunnel({
    plans: periodPlans, leads, meetings, products, period, startDate, cycles: 4,
  }), [periodPlans, leads, meetings, products, period, startDate]);

  const channelFunnel = useMemo(() => forecastChannelFunnel({
    plans: periodPlans, channels, period, startDate, cycles: 4,
  }), [periodPlans, channels, period, startDate]);

  if (periodPlans.length === 0) return null;

  return (
    <>
      <div className="mt-10 pt-8 border-t border-ink-soft/60">
        <h2 className="text-[13px] font-semibold tracking-tight">{period} Activity Plan — Roll-Up</h2>
        <p className="text-[11.5px] text-muted-foreground mt-1 mb-3">
          Vertical totals roll into entity totals, and entity totals into company totals. Customer and
          channel partner figures are kept apart at every level.
        </p>

        {rollup.entities.filter((e) => e.verticals.some((v) => v.plans.length)).map((e) => (
          <div key={e.entity.id} className="mb-2 border border-ink-soft rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/30 border-b border-ink-soft flex-wrap">
              <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-[12.5px] font-semibold">{e.entity.name}</span>
              <div className="ml-auto flex gap-5 flex-wrap text-[11px]">
                <Pair label="Customer Meetings" a={e.actual.new_meetings + e.actual.existing_meetings} p={e.promised.new_meetings + e.promised.existing_meetings} />
                <Pair label="Partner Meetings" a={e.actual.channel_meetings} p={e.promised.channel_meetings} />
              </div>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800/60">
              {e.verticals.filter((v) => v.plans.length).map((v) => (
                <div key={v.vertical.id} className="flex items-center gap-2 px-4 py-2.5 pl-8 hover:bg-muted/20 flex-wrap">
                  <Layers className="w-3 h-3 text-muted-foreground" />
                  <span className="text-[12px] font-medium">{v.vertical.name}</span>
                  <div className="ml-auto flex gap-5 flex-wrap text-[11px] items-center">
                    <Pair label="Meetings" a={v.actual.new_meetings + v.actual.existing_meetings} p={v.promised.new_meetings + v.promised.existing_meetings} />
                    <Pair label="Calls" a={v.actual.new_calls + v.actual.existing_calls} p={v.promised.new_calls + v.promised.existing_calls} />
                    <Pair label="Emails" a={v.actual.new_emails + v.actual.existing_emails} p={v.promised.new_emails + v.promised.existing_emails} />
                    <button
                      title="Delete This Plan"
                      onClick={() => { v.plans.forEach((p) => removeActivityPlan(p.id)); toast.success('Activity plan removed'); }}
                      className="p-1 rounded hover:bg-muted"
                    >
                      <Trash2 className="w-3 h-3 text-muted-foreground hover:text-bss-red" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        <div className="rounded-xl border border-ink-soft px-4 py-3 flex items-center gap-4 flex-wrap bg-muted/20">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Company Total</span>
          <div className="ml-auto flex gap-7 flex-wrap">
            <Big label="Customer Meetings" a={rollup.actual.new_meetings + rollup.actual.existing_meetings} p={rollup.promised.new_meetings + rollup.promised.existing_meetings} />
            <Big label="Phone Calls" a={rollup.actual.new_calls + rollup.actual.existing_calls} p={rollup.promised.new_calls + rollup.promised.existing_calls} />
            <Big label="Emails" a={rollup.actual.new_emails + rollup.actual.existing_emails} p={rollup.promised.new_emails + rollup.promised.existing_emails} />
            <Big label="Partner Meetings" a={rollup.actual.channel_meetings} p={rollup.promised.channel_meetings} />
            <Big label="Active Partners" a={rollup.actual.channel_active_partners} p={rollup.promised.channel_active_partners} />
          </div>
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-[13px] font-semibold tracking-tight">Forecast — Two Separate Pipelines</h2>
        <p className="text-[11.5px] text-muted-foreground mt-1 mb-3">
          Each funnel is projected from its own targets and its own growth percentage. They never mix.
        </p>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <FunnelCard funnel={customerFunnel} icon={Users} />
          <FunnelCard funnel={channelFunnel} icon={Handshake} />
        </div>
      </div>
    </>
  );
}

function Pair({ label, a, p }: { label: string; a: number; p: number }) {
  const pctVal = p > 0 ? Math.round((a / p) * 100) : 0;
  return (
    <span className="text-muted-foreground whitespace-nowrap">
      {label}: <strong className="text-foreground tabular-nums">{a}</strong>
      <span className="tabular-nums"> / {p}</span>
      {p > 0 && (
        <span className={pctVal >= 100 ? ' text-green-600 dark:text-green-400' : ' text-amber-600'}> ({pctVal}%)</span>
      )}
    </span>
  );
}

function Big({ label, a, p }: { label: string; a: number; p: number }) {
  const pctVal = p > 0 ? Math.round((a / p) * 100) : 0;
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{label}</div>
      <div className="text-[18px] font-bold tabular-nums leading-tight mt-0.5">{a}</div>
      <div className="text-[10px] text-muted-foreground tabular-nums">Of {p}{p > 0 ? ` · ${pctVal}%` : ''}</div>
    </div>
  );
}

function FunnelCard({ funnel, icon: Icon }: { funnel: Funnel; icon: React.ElementType }) {
  return (
    <div className="rounded-xl border border-ink-soft overflow-hidden">
      <div className="px-4 py-2.5 border-b border-ink-soft flex items-center gap-2 flex-wrap">
        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-[12.5px] font-semibold">{funnel.name}</span>
        <span className="text-[11px] text-muted-foreground">· Growth {funnel.growPct || 0}%</span>
      </div>

      <div className="px-4 py-2 border-b border-ink-soft flex gap-5 flex-wrap">
        {funnel.basis.map((b) => (
          <span key={b.label} className="text-[11px] text-muted-foreground">
            {b.label}: <strong className="text-foreground tabular-nums">{b.value}</strong>
          </span>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="text-[10.5px] uppercase tracking-wider text-muted-foreground">
              <th className="text-left font-medium px-4 py-2">Period</th>
              {funnel.periods[0]?.stages.map((s) => (
                <th key={s.label} className="text-right font-medium px-4 py-2 whitespace-nowrap">{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {funnel.periods.map((p) => (
              <tr key={p.index} className="border-t border-ink-soft/60">
                <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">{fmtDate(p.start)}</td>
                {p.stages.map((s) => (
                  <td key={s.label} className="px-4 py-2 text-right tabular-nums font-medium whitespace-nowrap">
                    {s.currency ? fmtCur(s.value) : s.value}
                    {s.rate !== undefined && <span className="text-[10px] text-muted-foreground font-normal"> ({s.rate}%)</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
