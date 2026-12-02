import { useMemo, useState, type ReactNode } from 'react';
import { useDataStore } from '@/services/dataStore';
import { useHierarchyFilter } from '@/hooks/useHierarchyFilter';
import { todayISO, fmtDate } from '@/utils';
import { ChevronRight, ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Select } from '@/components/shared/Select';

/**
 * THE standard filter bar. Used unchanged in Dashboard, Promised vs Actual,
 * Reports, Products, Quotations and Collections so the filter order never
 * changes as the user moves around the application:
 *
 *   Company Wide → Entities → Vertical → Salespersons → Period
 *
 * At rest it is a single line: the scope you are in, and the period it
 * covers. **Drill Down** opens the whole hierarchy beneath it. Most of the
 * time the scope only needs to be read, not changed, so the controls stay
 * folded away and the page keeps its room for the figures.
 *
 * Opened, the hierarchy is drawn as a hierarchy: each level is named above
 * its own control and the levels are joined by arrows, so it is obvious
 * that a vertical sits inside an entity and that narrowing one narrows the
 * next. Company Wide is the root — the scope you are in until you choose to
 * go narrower, and the one press that takes you back out.
 *
 * Because the order and the wording are identical everywhere, users learn
 * the navigation once. The state is shared, so the current scope follows
 * them between modules.
 */

type PeriodPreset = { key: string; label: string; range: () => [string, string] };

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

function fyRange(): [string, string] {
  // Indian financial year: 1 April → 31 March
  const now = new Date();
  const y = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return [`${y}-04-01`, `${y + 1}-03-31`];
}

const PERIOD_PRESETS: PeriodPreset[] = [
  { key: 'all', label: 'All Time', range: () => ['', ''] },
  { key: '30', label: 'Last 30 Days', range: () => [daysAgo(30), todayISO()] },
  { key: '90', label: 'Last 90 Days', range: () => [daysAgo(90), todayISO()] },
  { key: 'fy', label: 'This FY', range: fyRange },
];

/** One rung of the hierarchy: what the level is called, and its control. */
function Level({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground mb-1.5">
        {label}
      </div>
      {children}
    </div>
  );
}

/** The join between two levels, sitting on the controls' own line. */
function Rung() {
  return <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mb-2.5" />;
}

export function HierarchyFilterBar({
  showSalesperson = true,
  showPeriod = true,
  className = '',
}: {
  showSalesperson?: boolean;
  showPeriod?: boolean;
  className?: string;
}) {
  const store = useDataStore();
  const entities = store.entities || [];
  const verticals = store.verticals || [];
  const salespersons = store.salespersons || [];

  const {
    entityId, verticalId, salespersonId, startDate, endDate,
    setEntity, setVertical, setSalesperson, setPeriod, reset,
  } = useHierarchyFilter();

  // Level 2 only ever offers verticals of the selected entity.
  const availableVerticals = useMemo(
    () => (entityId ? verticals.filter((v) => v.entity_id === entityId) : verticals),
    [verticals, entityId],
  );

  /**
   * Choosing a custom range has to be remembered, not worked out from the
   * dates: seeding it with a month would otherwise match the Last 30 Days
   * preset exactly, the dropdown would snap back to that preset, and the
   * two date boxes would never appear.
   */
  const [customChosen, setCustomChosen] = useState(false);

  const matchedPreset = useMemo(() => {
    if (!startDate && !endDate) return 'all';
    return PERIOD_PRESETS.find((p) => {
      const [s, e] = p.range();
      return s === startDate && e === endDate;
    })?.key ?? 'custom';
  }, [startDate, endDate]);

  const activePreset = customChosen ? 'custom' : matchedPreset;

  const isFiltered = !!(entityId || verticalId || salespersonId);
  const sel = 'px-3 py-2 text-[13px] font-semibold';

  /** The controls stay folded away until the scope actually needs changing. */
  const [open, setOpen] = useState(false);

  const entityName = entities.find((e) => e.id === entityId)?.name;
  const verticalName = verticals.find((v) => v.id === verticalId)?.name;
  const personName = salespersons.find((s) => s.id === salespersonId)?.name;

  /** Where you are, read down the hierarchy. */
  const path = ['Company Wide', entityName, verticalName, personName].filter(Boolean).join('  ›  ');

  /** The period in words, so the closed bar still says what it covers. */
  const periodLabel = activePreset === 'custom'
    ? (startDate && endDate ? `${fmtDate(startDate)} → ${fmtDate(endDate)}` : 'Custom Date Range')
    : (PERIOD_PRESETS.find((p) => p.key === activePreset)?.label ?? 'All Time');

  return (
    <div className={`card-bold mb-6 ${open ? 'p-5' : 'px-5 py-3.5'} ${className}`}>
      {/* ── At rest: one line saying where you are and what it covers ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="eyebrow">Viewing</span>
        <span className="text-[14px] font-bold">{path}</span>
        {showPeriod && (
          <>
            <span className="text-muted-foreground">·</span>
            <span className="text-[13px] font-semibold text-muted-foreground tabular-nums">
              {periodLabel}
            </span>
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          {isFiltered && (
            <button
              onClick={reset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Company Wide
            </button>
          )}
          <button
            onClick={() => setOpen((v) => !v)}
            className="btn-outline py-1.5 px-3.5 text-[12.5px]"
            title={open ? 'Hide The Filters' : 'Narrow By Entity, Vertical, Salesperson Or Period'}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Drill Down
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* ── Opened: the whole hierarchy ── */}
      {open && (
      <div className="flex flex-wrap items-end gap-x-3 gap-y-4 mt-5 pt-5 border-t-2 border-ink-soft">
        {/* Level 0 — the scope you are in until you narrow it. */}
        <Level label="Viewing">
          <button
            onClick={reset}
            disabled={!isFiltered}
            title={isFiltered ? 'Back To The Whole Company' : 'You Are Viewing The Whole Company'}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-bold border-2 transition-colors ${
              isFiltered
                ? 'border-ink bg-card text-foreground hover:bg-muted'
                : 'border-ink bg-ink text-background cursor-default'
            }`}
          >
            {isFiltered && <RotateCcw className="w-3.5 h-3.5" />}
            Company Wide
          </button>
        </Level>

        <Rung />

        <Level label="Entities">
          <Select value={entityId} onChange={(e) => setEntity(e.target.value)} className={sel}>
            <option value="">All Entities</option>
            {entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </Level>

        <Rung />

        <Level label="Vertical">
          <Select value={verticalId} onChange={(e) => setVertical(e.target.value)} className={sel}>
            <option value="">All Verticals</option>
            {availableVerticals.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </Select>
        </Level>

        {showSalesperson && (
          <>
            <Rung />
            <Level label="Salespersons">
              <Select
                value={salespersonId}
                onChange={(e) => setSalesperson(e.target.value)}
                className={sel}
              >
                <option value="">Anyone</option>
                {salespersons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Level>
          </>
        )}

        {/* Period stands apart from the hierarchy — it cuts across all of it. */}
        {showPeriod && (
          <div className="flex flex-wrap items-end gap-3 ml-auto pl-5 border-l-2 border-ink-soft">
            <Level label="Period">
              <Select
                value={activePreset}
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setCustomChosen(true);
                    if (!startDate && !endDate) setPeriod(daysAgo(30), todayISO());
                    return;
                  }
                  setCustomChosen(false);
                  const preset = PERIOD_PRESETS.find((p) => p.key === e.target.value);
                  if (preset) { const [s, en] = preset.range(); setPeriod(s, en); }
                }}
                className={sel}
              >
                {PERIOD_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                <option value="custom">Custom Date Range</option>
              </Select>
            </Level>

            {activePreset === 'custom' && (
              <>
                <Level label="From">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setPeriod(e.target.value, endDate)}
                    className={sel}
                  />
                </Level>
                <Level label="To">
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setPeriod(startDate, e.target.value)}
                    className={sel}
                  />
                </Level>
              </>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
