import { useState, useEffect, useMemo } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { todayISO, fmtDate } from '@/utils';
import type { TargetPeriod } from '@/types';
import { derivePeriodEnd, findExistingPlan, promisedForOccurrence } from '@/services/targetEngine';
import { findActivityPlan } from '@/services/activityEngine';
import { PERIODS, inp, lbl, MONTH_NAMES, QUARTERS, isoOf } from './shared';
import { PageHeader } from '@/components/shared/Page';
import { WizardStep, WizardNav, ChoiceButton } from '@/components/shared/Wizard';
import { TargetWizard } from './TargetWizard';
import { MeetingWizard, MeetingRollup } from './MeetingTargetsSection';
import { ChannelWizard, ChannelRollup } from './ChannelTargetsSection';
import { SalesBreakupSection } from './SalesBreakupSection';
import { Select } from '@/components/shared/Select';

type SectionKey = 'totality' | 'meetings' | 'channel' | 'breakup';

const SECTIONS: Array<{ key: SectionKey; label: string; blurb: string }> = [
  { key: 'totality', label: 'Sales Totality', blurb: 'Plan quotes, purchase orders, sales and collection — one vertical at a time.' },
  { key: 'meetings', label: 'Meetings', blurb: 'Plan meetings, calls and emails for new and existing customers — one vertical at a time.' },
  { key: 'channel', label: 'Channel Partners', blurb: 'Plan how many partners to sign and meet, with a grow number each period.' },
  { key: 'breakup', label: 'Sales Break Up', blurb: 'Everything set in Sales Totality, totalled automatically.' },
];

/** Where the planning flow has reached. One screen is on show at a time. */
type View = 'period' | 'entity' | 'vertical' | 'wizard';

/**
 * SET TARGETS
 *
 * Every target type is a guided flow rather than a single page:
 *
 *   Period → Entity → Vertical → its own steps → Save & Plan Next Vertical
 *
 * Saving returns to the vertical list so the next vertical can be planned
 * straight away, and choosing a different entity is one step back from
 * there. Sales Totality, Meetings and Channel Partners all walk that same
 * path; only the steps in the middle differ. Sales Break Up enters nothing
 * — it is the total of what the others planned — so it stays a report.
 */
export function TargetsPage({ back }: {
  /** Set when Admin hands the page over, so there is still a way out. */
  back?: { label: string; onClick: () => void };
} = {}) {
  const { setActiveModule } = useAppStore();
  const store = useDataStore();
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const targets = store.targets;
  const activityTargets = store.activityTargets || [];

  useEffect(() => { setActiveModule('targets'); }, [setActiveModule]);

  const now = new Date();
  const [section, setSection] = useState<SectionKey>('totality');
  const [period, setPeriod] = useState<TargetPeriod>('Monthly');
  const [weekStart, setWeekStart] = useState(todayISO());
  const [month, setMonth] = useState(now.getMonth());
  const [quarter, setQuarter] = useState(Math.floor(now.getMonth() / 3));
  const [year, setYear] = useState(now.getFullYear());

  const [view, setView] = useState<View>('period');
  const [entityId, setEntityId] = useState('');
  const [verticalId, setVerticalId] = useState('');

  const startDate = useMemo(() => {
    switch (period) {
      case 'Weekly': return weekStart;
      case 'Monthly': return isoOf(new Date(year, month, 1));
      case 'Quarterly': return isoOf(new Date(year, QUARTERS[quarter].months[0], 1));
      case 'Yearly': return `${year}-01-01`;
    }
  }, [period, weekStart, month, quarter, year]);

  const endDate = derivePeriodEnd(startDate, period);
  const ctx = { period, startDate, endDate };

  const entityVerticals = useMemo(
    () => verticals.filter((v) => v.entity_id === entityId),
    [verticals, entityId],
  );
  const entityName = (id: string) => entities.find((e) => e.id === id)?.name || '';

  /**
   * Whether a vertical already carries a plan for the section on screen.
   * Each section keeps its own answer, so the ticks on the vertical list
   * always describe the targets being planned rather than some other kind.
   */
  const planStateFor = useMemo(() => {
    return (eid: string, vid: string): { done: boolean; note: string } => {
      if (section === 'totality') {
        const plan = findExistingPlan(targets, eid, vid);
        return {
          done: !!plan,
          note: plan
            ? `Planned — entered as ${plan.period} from ${fmtDate(plan.start_date)}`
            : 'Not planned yet',
        };
      }
      const plan = findActivityPlan(activityTargets, eid, vid);
      if (section === 'meetings') {
        const set = !!plan && !!(plan.new_meetings || plan.new_calls || plan.new_emails
          || plan.existing_meetings || plan.existing_calls || plan.existing_emails);
        return {
          done: set,
          note: set
            ? `Planned — ${(plan!.new_meetings || 0) + (plan!.existing_meetings || 0)} meetings, `
              + `${(plan!.new_calls || 0) + (plan!.existing_calls || 0)} calls, `
              + `${(plan!.new_emails || 0) + (plan!.existing_emails || 0)} emails`
            : 'Not planned yet',
        };
      }
      const set = !!plan && !!(plan.channel_new_partners || plan.channel_meetings);
      return {
        done: set,
        note: set
          ? `Planned — ${plan!.channel_new_partners || 0} partners, ${plan!.channel_meetings || 0} meetings`
          : 'Not planned yet',
      };
    };
  }, [section, targets, activityTargets]);

  const plannedCountIn = (eid: string) =>
    verticals.filter((v) => v.entity_id === eid && planStateFor(eid, v.id).done).length;

  const years = [now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];
  const sel = 'px-2.5 py-2 rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-1 focus:ring-bss-red/30';

  /** Picking the particular week, month, quarter or year — the way it is named. */
  const whichOne = (
    <div className="flex items-end gap-3 flex-wrap">
      {period === 'Weekly' && (
        <div>
          <label className={lbl}>Week Starting</label>
          <input type="date" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} className={inp} />
        </div>
      )}
      {period === 'Monthly' && (
        <div>
          <label className={lbl}>Month</label>
          <Select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={sel}>
            {MONTH_NAMES.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </Select>
        </div>
      )}
      {period === 'Quarterly' && (
        <div>
          <label className={lbl}>Quarter</label>
          <Select value={quarter} onChange={(e) => setQuarter(Number(e.target.value))} className={sel}>
            {QUARTERS.map((q, i) => <option key={q.label} value={i}>{q.label}</option>)}
          </Select>
        </div>
      )}
      {period !== 'Weekly' && (
        <div>
          <label className={lbl}>Year</label>
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className={sel}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
        </div>
      )}
      <span className="text-[11px] text-muted-foreground pb-2">
        Covers {fmtDate(startDate)} → {fmtDate(endDate)}
      </span>
    </div>
  );

  /** With one entity there is nothing to choose, so that step is skipped. */
  function afterPeriod() {
    if (entities.length === 1) { setEntityId(entities[0].id); setView('vertical'); return; }
    // Otherwise start on the default entity — still a choice, just pre-made.
    if (!entityId) setEntityId((entities.find((e) => e.is_default) || entities[0]).id);
    setView('entity');
  }

  /** Moving between target types keeps the period but restarts the walk. */
  function chooseSection(key: SectionKey) {
    setSection(key);
    setVerticalId('');
    setView('period');
  }

  /**
   * Every plan that has been set, whichever tab is on screen.
   *
   * Sales Totality and the two activity plans are separate promises against
   * the same entity and vertical, so each gets its own worksheet rather than
   * being flattened into one table with half its columns blank.
   */
  const exportPages = useMemo(() => {
    const entityName = (id: string) => entities.find((e) => e.id === id)?.name || '';
    const verticalName = (id: string) => verticals.find((v) => v.id === id)?.name || '';

    return [
      {
        name: 'Sales Totality',
        sections: [
          { title: 'Scope', meta: [
            ['Period', period],
            ['Covers', `${fmtDate(startDate)} to ${fmtDate(endDate)}`],
            ['Exported', new Date().toLocaleString('en-IN')],
          ] as Array<[string, string | number]> },
          {
            title: 'Sales Targets By Vertical',
            columns: [
              { key: 'entity', label: 'Entity' },
              { key: 'vertical', label: 'Vertical' },
              { key: 'enteredAs', label: 'Entered As' },
              { key: 'from', label: 'From' },
              { key: 'grow', label: 'Grow %' },
              { key: 'quoteValue', label: 'Promised Quote Value' },
              { key: 'quoteCount', label: 'Promised Quotes' },
              { key: 'poValue', label: 'Promised PO Value' },
              { key: 'poCount', label: 'Promised POs' },
              { key: 'salesValue', label: 'Promised Sales Value' },
              { key: 'salesQty', label: 'Promised Sales Qty' },
              { key: 'collection', label: 'Promised Collection' },
            ],
            rows: targets.map((t) => {
              const pv = promisedForOccurrence(t, 0);
              return {
                entity: entityName(t.entity_id), vertical: verticalName(t.vertical_id),
                enteredAs: t.period, from: t.start_date, grow: t.grow_pct || 0,
                quoteValue: pv.total.quote_total, quoteCount: pv.total.quote_count,
                poValue: pv.total.po_total, poCount: pv.total.po_count,
                salesValue: pv.total.sales_value, salesQty: pv.total.sales_qty,
                collection: pv.total.collection_value,
              };
            }),
          },
        ],
      },
      {
        name: 'Meetings',
        sections: [{
          title: 'Customer Activity Targets',
          columns: [
            { key: 'entity', label: 'Entity' },
            { key: 'vertical', label: 'Vertical' },
            { key: 'period', label: 'Period' },
            { key: 'grow', label: 'Growth %' },
            { key: 'newMeetings', label: 'New — Meetings' },
            { key: 'newCalls', label: 'New — Calls' },
            { key: 'newEmails', label: 'New — Emails' },
            { key: 'exMeetings', label: 'Existing — Meetings' },
            { key: 'exCalls', label: 'Existing — Calls' },
            { key: 'exEmails', label: 'Existing — Emails' },
          ],
          rows: activityTargets
            .filter((a) => a.new_meetings || a.new_calls || a.new_emails
              || a.existing_meetings || a.existing_calls || a.existing_emails)
            .map((a) => ({
              entity: entityName(a.entity_id), vertical: verticalName(a.vertical_id),
              period: a.period, grow: a.customer_grow_pct || 0,
              newMeetings: a.new_meetings || 0, newCalls: a.new_calls || 0, newEmails: a.new_emails || 0,
              exMeetings: a.existing_meetings || 0, exCalls: a.existing_calls || 0, exEmails: a.existing_emails || 0,
            })),
        }],
      },
      {
        name: 'Channel Partners',
        sections: [{
          title: 'Channel Partner Targets',
          columns: [
            { key: 'entity', label: 'Entity' },
            { key: 'vertical', label: 'Vertical' },
            { key: 'period', label: 'Period' },
            { key: 'partners', label: 'Partners To Sign' },
            { key: 'partnerGrow', label: 'Partner Grow Number' },
            { key: 'meetings', label: 'Partner Meetings' },
            { key: 'meetingGrow', label: 'Meeting Grow Number' },
          ],
          rows: activityTargets
            .filter((a) => a.channel_new_partners || a.channel_meetings)
            .map((a) => ({
              entity: entityName(a.entity_id), vertical: verticalName(a.vertical_id),
              period: a.period,
              partners: a.channel_new_partners || 0, partnerGrow: a.channel_partner_grow || 0,
              meetings: a.channel_meetings || 0, meetingGrow: a.channel_meeting_grow || 0,
            })),
        }],
      },
    ];
  }, [targets, activityTargets, entities, verticals, period, startDate, endDate]);

  const active = SECTIONS.find((s) => s.key === section)!;
  const guided = section !== 'breakup';

  return (
    <div className="page-column">
      <PageHeader title="Set Targets" purpose={active.blurb} exportPages={exportPages} back={back} />

      <div className="flex border-b-2 border-ink-soft mb-7 overflow-x-auto">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            onClick={() => chooseSection(s.key)}
            className={`px-5 py-3 text-[14px] border-b-[3px] -mb-0.5 whitespace-nowrap transition-colors ${
              section === s.key
                ? 'text-bss-red border-bss-red font-bold'
                : 'font-semibold text-muted-foreground border-transparent hover:text-foreground'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {entities.length === 0 ? (
        <p className="text-[12.5px] text-muted-foreground">
          No entities configured yet. Add one in Admin → Entities before setting targets.
        </p>
      ) : guided ? (
        <>
          {/* ── STEP 1 — which period ── */}
          {view === 'period' && (
            <>
              <WizardStep
                title="Which Period Are You Planning?"
                question="Every other period is worked out from this one, so you only ever enter a number once."
              >
                <div className="flex flex-wrap gap-1.5 mb-5">
                  {PERIODS.map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={`px-4 py-1.5 rounded-md text-[11.5px] font-medium border transition-colors ${
                        period === p
                          ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 border-gray-900 dark:border-white'
                          : 'border-ink-soft text-muted-foreground hover:text-foreground hover:border-gray-300'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                {whichOne}
              </WizardStep>
              <WizardNav onNext={afterPeriod} nextLabel="Next" />
            </>
          )}

          {/* ── STEP 2 — which entity ── */}
          {view === 'entity' && (
            <>
              <WizardStep
                title="Which Entity Are You Planning For?"
                question={`${period} · ${fmtDate(startDate)} → ${fmtDate(endDate)}`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-2.5">
                  {entities.map((e) => {
                    const vs = verticals.filter((v) => v.entity_id === e.id);
                    const plannedCount = plannedCountIn(e.id);
                    return (
                      <ChoiceButton
                        key={e.id}
                        label={e.name + (e.is_default ? '  ·  Default Entity' : '')}
                        sub={vs.length === 0
                          ? 'No verticals yet — add them in Admin → Verticals'
                          : `${plannedCount} of ${vs.length} verticals planned`}
                        selected={entityId === e.id}
                        done={vs.length > 0 && plannedCount === vs.length}
                        onClick={() => { setEntityId(e.id); setVerticalId(''); setView('vertical'); }}
                      />
                    );
                  })}
                </div>
              </WizardStep>
              <WizardNav onBack={() => setView('period')} backLabel="Change Period" />
            </>
          )}

          {/* ── STEP 3 — which vertical ── */}
          {view === 'vertical' && (
            <>
              <WizardStep
                title="Which Vertical Are You Planning?"
                question={`${entityName(entityId)} · ${period} · ${fmtDate(startDate)} → ${fmtDate(endDate)}`}
              >
                {entityVerticals.length === 0 ? (
                  <p className="text-[12.5px] text-muted-foreground">
                    {entityName(entityId)} has no verticals yet. Add them in Admin → Verticals.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-2.5">
                    {entityVerticals.map((v) => {
                      const state = planStateFor(entityId, v.id);
                      return (
                        <ChoiceButton
                          key={v.id}
                          label={v.name}
                          sub={state.note}
                          done={state.done}
                          onClick={() => { setVerticalId(v.id); setView('wizard'); }}
                        />
                      );
                    })}
                  </div>
                )}
              </WizardStep>
              <WizardNav
                onBack={() => setView(entities.length === 1 ? 'period' : 'entity')}
                backLabel={entities.length === 1 ? 'Change Period' : 'Choose Another Entity'}
              />

              {/* What every vertical has promised so far, under the list it
                  was promised from. Never inside a step. */}
              {section === 'meetings' && <MeetingRollup {...ctx} />}
              {section === 'channel' && <ChannelRollup {...ctx} />}
            </>
          )}

          {/* ── STEP 4 — the targets themselves ── */}
          {view === 'wizard' && section === 'totality' && (
            <TargetWizard
              entityId={entityId}
              verticalId={verticalId}
              {...ctx}
              onSaved={() => { setVerticalId(''); setView('vertical'); }}
              onExit={() => { setVerticalId(''); setView('vertical'); }}
            />
          )}
          {view === 'wizard' && section === 'meetings' && (
            <MeetingWizard
              entityId={entityId}
              verticalId={verticalId}
              {...ctx}
              onSaved={() => { setVerticalId(''); setView('vertical'); }}
              onExit={() => { setVerticalId(''); setView('vertical'); }}
            />
          )}
          {view === 'wizard' && section === 'channel' && (
            <ChannelWizard
              entityId={entityId}
              verticalId={verticalId}
              {...ctx}
              onSaved={() => { setVerticalId(''); setView('vertical'); }}
              onExit={() => { setVerticalId(''); setView('vertical'); }}
            />
          )}
        </>
      ) : (
        <SalesBreakupSection {...ctx} />
      )}
    </div>
  );
}
