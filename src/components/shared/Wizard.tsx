import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

/**
 * Shared wizard furniture — one question on screen at a time.
 *
 * Heavy forms are broken into steps rather than into smaller fonts: the
 * user sees the current section only, moves with Next and Back, saves, and
 * is returned to where they can start the next item. Every screen that used
 * to be a wall of fields uses these pieces:
 *
 *   WizardLayout  the step on the left, a running summary on the right
 *   WizardRail    where you are, and what is already done
 *   WizardStep    the question, its explanation, and its fields
 *   WizardNav     Back · Next · Save, always in the same place
 *   SummaryCard   what has been entered so far, kept in view while entering
 *
 * A step asks for little, so on its own it leaves the screen looking empty.
 * WizardLayout is why it does not: the question uses the width it needs and
 * the running total sits beside it, so the page is full without the user
 * being shown more to fill in.
 */

/**
 * The two columns every guided screen uses: the question at a comfortable
 * reading width, and beside it what the answers add up to so far. Below
 * `xl` the summary drops underneath, so nothing is lost on a laptop.
 */
export function WizardLayout({
  children, aside,
}: {
  children: ReactNode;
  /** The running summary. Omitted on steps that are already a summary. */
  aside?: ReactNode;
}) {
  return (
    <div className={`grid grid-cols-1 gap-x-6 gap-y-6 items-start ${
      aside ? 'xl:grid-cols-[minmax(0,1fr)_320px]' : ''
    }`}>
      <div className="min-w-0">{children}</div>
      {aside && <div className="min-w-0 xl:sticky xl:top-2">{aside}</div>}
    </div>
  );
}

/** What has been entered so far, kept beside the step being answered. */
export function SummaryCard({
  title, note, children,
}: {
  title: string;
  /** A quiet line under the rule at the foot of the card. */
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className="card-quiet px-5 py-5">
      <div className="eyebrow mb-4">{title}</div>
      <div className="space-y-4">{children}</div>
      {note && (
        <p className="text-[11.5px] text-muted-foreground mt-5 pt-4 border-t-2 border-ink-soft">
          {note}
        </p>
      )}
    </div>
  );
}

/** One line of a SummaryCard — a label, what it comes to, and how it got there. */
export function SummaryRow({
  label, value, sub, current, empty,
}: {
  label: string;
  value: string;
  sub?: string;
  /** The step being answered right now, marked so the eye can find it. */
  current?: boolean;
  /** Nothing entered for this one yet. */
  empty?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div className="min-w-0">
        <div className={`text-[13px] truncate ${
          current ? 'text-foreground font-bold' : 'text-muted-foreground font-medium'
        }`}>
          {label}
        </div>
        {sub && <div className="text-[11.5px] text-muted-foreground truncate mt-0.5">{sub}</div>}
      </div>
      <div className={`text-[14px] font-bold tabular-nums whitespace-nowrap ${
        empty ? 'text-muted-foreground' : 'text-foreground'
      }`}>
        {value}
      </div>
    </div>
  );
}

/** The heading of a SummaryCard's closing total. */
export function SummaryTotal({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pt-4 mt-1 border-t-2 border-ink-soft">
      <div className="eyebrow text-muted-foreground">{label}</div>
      <div className="text-[19px] font-extrabold tabular-nums">{value}</div>
    </div>
  );
}

export interface RailStep {
  key: string;
  /** Short enough to sit under a progress bar. */
  label: string;
  done?: boolean;
}

export function WizardRail({
  steps, current, onJump,
}: {
  steps: RailStep[];
  /** Index into `steps`. */
  current: number;
  /** Omitted when steps must be walked in order. */
  onJump?: (index: number) => void;
}) {
  return (
    <div className="flex items-center gap-2 mb-7">
      {steps.map((s, i) => {
        const state = s.done ? 'done' : i === current ? 'current' : 'todo';
        const Tag: any = onJump ? 'button' : 'div';
        return (
          <Tag
            key={s.key}
            onClick={onJump ? () => onJump(i) : undefined}
            title={s.label}
            className={`flex-1 min-w-0 text-left ${onJump ? 'group' : ''}`}
          >
            <div className={`h-1.5 rounded-full transition-colors ${
              state === 'done' ? 'bg-green-600'
                : state === 'current' ? 'bg-bss-red'
                  : 'bg-ink-soft'
            }`} />
            <div className={`text-[11.5px] mt-2 truncate transition-colors ${
              state === 'current' ? 'text-foreground font-bold' : 'text-muted-foreground'
            }`}>
              {s.label}
            </div>
          </Tag>
        );
      })}
    </div>
  );
}

/**
 * The question, stated large, inside its own panel — the way the step is
 * announced matters as much as the fields under it. A step is one panel;
 * the panels stack down the page with air between them.
 */
export function WizardStep({
  title, question, children, aside,
}: {
  title: string;
  /** The one thing this step is asking. Sits under the title, quietly. */
  question?: string;
  children: ReactNode;
  /** Context for the step — which entity and vertical you are inside, say. */
  aside?: ReactNode;
}) {
  return (
    <div className="card-bold p-7 mb-6">
      <h2 className="text-[28px] font-extrabold tracking-tight leading-[1.12]">{title}</h2>
      {question && (
        <p className="text-[14.5px] text-muted-foreground mt-2 max-w-[68ch]">{question}</p>
      )}
      {aside && <div className="mt-3">{aside}</div>}
      <div className="mt-7">{children}</div>
    </div>
  );
}

export function WizardNav({
  onBack, onNext, nextLabel = 'Next', nextDisabled, backLabel = 'Back',
  extra, hint,
}: {
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  backLabel?: string;
  /** A secondary action, such as "Save & Plan Next Vertical". */
  extra?: ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      {onBack && (
        <button onClick={onBack} className="btn-outline">
          <ArrowLeft className="w-4 h-4" /> {backLabel}
        </button>
      )}
      {hint && <span className="text-[12.5px] text-muted-foreground">{hint}</span>}
      <div className="ml-auto flex items-center gap-3 flex-wrap">
        {extra}
        {onNext && (
          <button onClick={onNext} disabled={nextDisabled} className="btn-primary">
            {nextLabel} <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/** A large, obvious choice — an entity, a vertical, a stage. */
export function ChoiceButton({
  label, sub, selected, done, onClick,
}: {
  label: string;
  sub?: string;
  selected?: boolean;
  /** Already configured — shown with a tick so it is clear what is left. */
  done?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-5 py-4 rounded-2xl border-2 transition-all hover:-translate-y-px ${
        selected
          ? 'border-bss-red shadow-lip bg-card'
          : 'border-ink-soft bg-card hover:border-ink hover:shadow-lip-ink'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-bold truncate">{label}</div>
          {sub && <div className="text-[12.5px] text-muted-foreground mt-1 truncate">{sub}</div>}
        </div>
        {done && <Check className="w-5 h-5 text-green-600 flex-shrink-0" strokeWidth={3} />}
      </div>
    </button>
  );
}
