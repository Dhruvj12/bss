import { useState, useEffect, useMemo } from 'react';
import { useDataStore } from '@/services/dataStore';
import { fmtDate } from '@/utils';
import { toast } from 'sonner';
import type { ActivityTargetPlan } from '@/types';
import {
  promisedActivityForOccurrence, computeActivityActuals, findActivityPlan,
  emptyActivityPlan, buildActivityRollup,
} from '@/services/activityEngine';
import { inp, lbl, type PeriodContext } from './shared';
import {
  WizardRail, WizardStep, WizardNav, WizardLayout, SummaryCard, SummaryRow,
} from '@/components/shared/Wizard';
import {
  Building2, Layers, ChevronRight, Users, CalendarCheck, Trash2, TrendingUp,
} from 'lucide-react';

/**
 * CHANNEL PARTNERS — its own target module, planned one step at a time.
 *
 *   Partners To Sign → Partner Meetings → Review → Save & Plan Next Vertical
 *
 * Both targets grow by a fixed NUMBER rather than a percentage: a target of
 * 2 partners with a grow number of 1 means 2 must be signed this period,
 * 3 the next, 4 the one after — a fixed step, not a percentage.
 */

type StepKey = 'partners' | 'meetings' | 'review';

const STEPS: Array<{ key: StepKey; label: string; title: string; question: string }> = [
  {
    key: 'partners', label: 'Partners', title: 'Channel Partners To Sign',
    question: 'How many new channel partners must be signed in this period?',
  },
  {
    key: 'meetings', label: 'Partner Meetings', title: 'Channel Partner Meetings',
    question: 'And how many meetings must happen with channel partners?',
  },
  {
    key: 'review', label: 'Review', title: 'Review And Save',
    question: 'This is what you are promising, and what the periods after it will require.',
  },
];

export function ChannelWizard({
  entityId, verticalId, period, startDate, endDate, onSaved, onExit,
}: PeriodContext & {
  entityId: string;
  verticalId: string;
  onSaved: (next: boolean) => void;
  onExit: () => void;
}) {
  const store = useDataStore();
  const { meetings, channels, saveActivityPlan } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];
  const plans = store.activityTargets || [];

  const entityName = entities.find((e) => e.id === entityId)?.name || '';
  const verticalName = verticals.find((v) => v.id === verticalId)?.name || '';

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ActivityTargetPlan | null>(null);

  useEffect(() => {
    const found = findActivityPlan(plans, entityId, verticalId);
    setDraft(found ? { ...found } : emptyActivityPlan(entityId, verticalId, period, startDate));
    setStep(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId, verticalId]);

  useEffect(() => {
    setDraft((d) => d ? { ...d, period, start_date: startDate, end_date: endDate } : d);
  }, [period, startDate, endDate]);

  const setField = (k: keyof ActivityTargetPlan, v: number) =>
    setDraft((d) => d ? { ...d, [k]: v } : d);

  // Live actuals for this vertical's channel partners.
  const actual = useMemo(() => {
    const vChannels = channels.filter((c) => (c.product_ids || []).some((pid) =>
      products.find((p) => p.id === pid)?.vertical_id === verticalId));
    const vMeetings = meetings.filter((m) => m.meeting_type === 'Channel Partner');
    return computeActivityActuals(
      { meetings: vMeetings, callLogs: [], correspondence: [], channels: vChannels, leads: [] },
      startDate, endDate);
  }, [channels, meetings, products, verticalId, startDate, endDate]);

  const promised = useMemo(() => draft ? promisedActivityForOccurrence(draft, 0) : null, [draft]);

  if (!draft || !promised) return null;

  const current = STEPS[step];
  const unit = period.replace('ly', '').toLowerCase();
  const Unit = unit.charAt(0).toUpperCase() + unit.slice(1);

  function save(andNext: boolean) {
    if (!draft) return;
    if (!draft.channel_new_partners && !draft.channel_meetings) {
      toast.error('Nothing planned yet — set at least one channel partner target.');
      return;
    }
    saveActivityPlan({ ...draft, period, start_date: startDate, end_date: endDate });
    toast.success(`Channel partner targets saved — ${entityName} › ${verticalName}`);
    onSaved(andNext);
  }

  const rail = STEPS.map((s, i) => ({ key: s.key, label: s.label, done: i < step }));

  const summary = (
    <SummaryCard
      title="This Vertical's Partner Plan"
      note={`A grow number is added every ${unit}, so each period asks for more than the one before it.`}
    >
      <SummaryRow
        label="Partners To Sign" current={step === 0}
        value={String(promised.channel_new_partners)} empty={!promised.channel_new_partners}
        sub={draft.channel_partner_grow
          ? `Growing by ${draft.channel_partner_grow} each ${unit}`
          : promised.channel_new_partners ? 'No growth set' : 'Not planned yet'}
      />
      <SummaryRow
        label="Partner Meetings" current={step === 1}
        value={String(promised.channel_meetings)} empty={!promised.channel_meetings}
        sub={draft.channel_meeting_grow
          ? `Growing by ${draft.channel_meeting_grow} each ${unit}`
          : promised.channel_meetings ? 'No growth set' : 'Not planned yet'}
      />
      <SummaryRow label="Signed So Far" value={String(actual.channel_new_partners)} sub="In this period" />
      <SummaryRow label="Meetings So Far" value={String(actual.channel_meetings)} sub="In this period" />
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
          {current.key === 'partners' && (
            <TargetAndGrow
              icon={Users}
              valueLabel={`Partners To Sign Per ${Unit}`}
              growLabel="Grow Number"
              hint={`The grow number is added every ${unit}, not a percentage. Leave it at 0 to ask for the same number every ${unit}.`}
              value={draft.channel_new_partners}
              grow={draft.channel_partner_grow}
              onValue={(v) => setField('channel_new_partners', v)}
              onGrow={(v) => setField('channel_partner_grow', v)}
            />
          )}

          {current.key === 'meetings' && (
            <TargetAndGrow
              icon={CalendarCheck}
              valueLabel={`Partner Meetings Per ${Unit}`}
              growLabel="Grow Number"
              hint={`The grow number is added every ${unit}, not a percentage. Leave it at 0 to ask for the same number every ${unit}.`}
              value={draft.channel_meetings}
              grow={draft.channel_meeting_grow}
              onValue={(v) => setField('channel_meetings', v)}
              onGrow={(v) => setField('channel_meeting_grow', v)}
            />
          )}

          {current.key === 'review' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-ink-soft divide-y divide-gray-100 dark:divide-gray-800/60">
                <ReviewRow
                  label="Channel Partners To Sign"
                  value={String(promised.channel_new_partners)}
                  sub={draft.channel_partner_grow ? `Grows by ${draft.channel_partner_grow} each ${unit}` : 'No growth set'}
                  actual={`${actual.channel_new_partners} signed so far`}
                  onEdit={() => setStep(0)}
                />
                <ReviewRow
                  label="Channel Partner Meetings"
                  value={String(promised.channel_meetings)}
                  sub={draft.channel_meeting_grow ? `Grows by ${draft.channel_meeting_grow} each ${unit}` : 'No growth set'}
                  actual={`${actual.channel_meetings} held so far`}
                  onEdit={() => setStep(1)}
                />
              </div>

              <Schedule draft={draft} period={period} unit={unit} />

              <p className="text-[11px] text-muted-foreground">
                "So far" comes from partners onboarded in this period and completed channel partner meetings.
                The full comparison is in Performance.
              </p>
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

/** One channel partner target with the fixed number it steps up by. */
function TargetAndGrow({
  icon: Icon, valueLabel, growLabel, hint, value, grow, onValue, onGrow,
}: {
  icon: React.ElementType;
  valueLabel: string;
  growLabel: string;
  hint: string;
  value: number;
  grow: number;
  onValue: (v: number) => void;
  onGrow: (v: number) => void;
}) {
  return (
    <div className="max-w-[480px]">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={`${lbl} flex items-center gap-1.5`}>
            <Icon className="w-3 h-3" /> {valueLabel}
          </label>
          <input type="number" value={value || ''} placeholder="0"
            onChange={(e) => onValue(Number(e.target.value))} className={inp} />
        </div>
        <div>
          <label className={`${lbl} flex items-center gap-1.5`}>
            <TrendingUp className="w-3 h-3" /> {growLabel}
          </label>
          <input type="number" value={grow || ''} placeholder="0"
            onChange={(e) => onGrow(Number(e.target.value))} className={inp} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground mt-3">{hint}</p>
    </div>
  );
}

function ReviewRow({ label, value, sub, actual, onEdit }: {
  label: string; value: string; sub?: string; actual?: string; onEdit: () => void;
}) {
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

/** The next few periods, so the step-up is obvious before saving. */
function Schedule({ draft, period, unit }: { draft: ActivityTargetPlan; period: string; unit: string }) {
  const cycles = [0, 1, 2, 3];
  const step = (base: number, grow: number, i: number) => Math.max(0, (base || 0) + (grow || 0) * i);
  if (!draft.channel_new_partners && !draft.channel_meetings) return null;
  return (
    <div>
      <h3 className="eyebrow mb-3">
        What Each {unit.charAt(0).toUpperCase() + unit.slice(1)} Will Require
      </h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {cycles.map((i) => (
          <div
            key={i}
            className={`rounded-lg px-3 py-2.5 border ${
              i === 0
                ? 'border-bss-red/40 bg-red-50/30 dark:bg-red-950/10'
                : 'border-ink-soft'
            }`}
          >
            <div className="text-[10.5px] font-medium text-muted-foreground">
              {i === 0 ? `This ${Unitise(unit)}` : `+${i} ${Unitise(unit)}${i > 1 ? 's' : ''}`}
            </div>
            <div className="text-[13px] font-semibold tabular-nums mt-1">
              {step(draft.channel_new_partners, draft.channel_partner_grow, i)} Partners
            </div>
            <div className="text-[11px] text-muted-foreground tabular-nums">
              {step(draft.channel_meetings, draft.channel_meeting_grow, i)} Meetings
            </div>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground mt-2.5">
        Each {period.toLowerCase()} cycle adds the grow number to the one before it.
      </p>
    </div>
  );
}

const Unitise = (u: string) => u.charAt(0).toUpperCase() + u.slice(1);

// ─── Roll-up ─────────────────────────────────────────────────

/** What every vertical promised for channel partners, added up. */
export function ChannelRollup({ startDate, endDate }: PeriodContext) {
  const store = useDataStore();
  const { leads, meetings, channels, callLogs, correspondence, removeActivityPlan } = store;
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const products = store.products || [];
  const plans = store.activityTargets || [];

  const rollup = useMemo(() => buildActivityRollup({
    entities, verticals, products, leads, meetings, channels,
    callLogs: (callLogs || []) as any,
    correspondence: (correspondence || []) as any,
    plans, from: startDate, to: endDate,
  }), [entities, verticals, products, leads, meetings, channels, callLogs, correspondence, plans, startDate, endDate]);

  if (plans.every((p) => !p.channel_new_partners && !p.channel_meetings)) return null;

  return (
    <div className="mt-10 pt-8 border-t border-ink-soft/60">
      <h2 className="text-[13px] font-semibold tracking-tight">Channel Partner Roll-Up</h2>
      <p className="text-[11.5px] text-muted-foreground mt-1 mb-3">
        {fmtDate(startDate)} → {fmtDate(endDate)} · vertical totals roll into entities, and entities into the company.
      </p>

      {rollup.entities
        .filter((e) => e.verticals.some((v) => v.plans.some((p) => p.channel_new_partners || p.channel_meetings)))
        .map((e) => (
          <div key={e.entity.id} className="mb-2 border border-ink-soft rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/30 border-b border-ink-soft flex-wrap">
              <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-[12.5px] font-semibold">{e.entity.name}</span>
              <div className="ml-auto flex gap-5 text-[11px]">
                <Pair label="Partners" a={e.actual.channel_new_partners} p={e.promised.channel_new_partners} />
                <Pair label="Meetings" a={e.actual.channel_meetings} p={e.promised.channel_meetings} />
              </div>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800/60">
              {e.verticals.filter((v) => v.plans.some((p) => p.channel_new_partners || p.channel_meetings)).map((v) => (
                <div key={v.vertical.id} className="flex items-center gap-2 px-4 py-2.5 pl-8 hover:bg-muted/20 flex-wrap">
                  <Layers className="w-3 h-3 text-muted-foreground" />
                  <span className="text-[12px] font-medium">{v.vertical.name}</span>
                  <div className="ml-auto flex gap-5 text-[11px] items-center">
                    <Pair label="Partners" a={v.actual.channel_new_partners} p={v.promised.channel_new_partners} />
                    <Pair label="Meetings" a={v.actual.channel_meetings} p={v.promised.channel_meetings} />
                    <button
                      title="Delete This Plan"
                      onClick={() => { v.plans.forEach((p) => removeActivityPlan(p.id)); toast.success('Targets removed'); }}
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
        <div className="ml-auto flex gap-7">
          <Big label="Channel Partners" a={rollup.actual.channel_new_partners} p={rollup.promised.channel_new_partners} />
          <Big label="Partner Meetings" a={rollup.actual.channel_meetings} p={rollup.promised.channel_meetings} />
        </div>
      </div>
    </div>
  );
}

function Pair({ label, a, p }: { label: string; a: number; p: number }) {
  const pct = p > 0 ? Math.round((a / p) * 100) : 0;
  return (
    <span className="text-muted-foreground whitespace-nowrap">
      {label}: <strong className="text-foreground tabular-nums">{a}</strong>
      <span className="tabular-nums"> / {p}</span>
      {p > 0 && (
        <span className={pct >= 100 ? ' text-green-600 dark:text-green-400' : ' text-amber-600'}> ({pct}%)</span>
      )}
    </span>
  );
}

function Big({ label, a, p }: { label: string; a: number; p: number }) {
  const pct = p > 0 ? Math.round((a / p) * 100) : 0;
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{label}</div>
      <div className="text-[18px] font-bold tabular-nums leading-tight mt-0.5">{a}</div>
      <div className="text-[10px] text-muted-foreground tabular-nums">Of {p}{p > 0 ? ` · ${pct}%` : ''}</div>
    </div>
  );
}
