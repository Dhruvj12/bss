import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/utils';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ExportMenu } from './ExportMenu';
import type { ExportColumn, ExportSheet, ExportPageSheet } from '@/utils/export';

/**
 * Shared page furniture.
 *
 * Every screen answers one question, so every screen states that question
 * once at the top and then shows only what is needed to answer it. These
 * primitives keep that promise consistent: one border weight, one radius,
 * one heading scale, generous whitespace.
 *
 * Every page is built the same way — a centred column of stacked panels.
 * The column has equal air on both sides, so a page with little on it
 * still reads as composed rather than as content that failed to fill the
 * screen, and a page with a lot on it never runs edge to edge.
 */

// ─── Page shell ──────────────────────────────────────────────
/** The column every screen is built in. Wrap a page's whole body. */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('page-column', className)}>{children}</div>;
}

// ─── Page header ─────────────────────────────────────────────
export function PageHeader({
  title, purpose, actions, back, exportData, exportSheets, exportPages, noExport,
}: {
  title: string;
  /** The single question this page answers. */
  purpose?: string;
  actions?: ReactNode;
  back?: { label: string; to?: string; onClick?: () => void };
  /**
   * The page's data, for CSV and Excel. Omit it and the Export button still
   * appears, offering PDF Print — which every page can honestly do, because
   * it prints the page itself.
   */
  exportData?: { columns: ExportColumn[]; rows: Record<string, unknown>[] };
  /** For a screen built of tabs — one worksheet per tab. */
  exportSheets?: ExportSheet[];
  /** The page laid out on a sheet: scope, scorecards, then its tables. */
  exportPages?: ExportPageSheet[];
  /** For a screen where exporting makes no sense — configuration, say. */
  noExport?: boolean;
}) {
  const navigate = useNavigate();
  return (
    <div className="mb-6">
      {/* Only on paper: what this sheet is, and when it was taken. */}
      <div className="print-header mb-5 pb-3 border-b-2 border-ink">
        <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-bss-red">
          BSS Sales Cultivator
        </div>
        <div className="flex items-baseline justify-between gap-4 mt-1">
          <span className="text-[20px] font-extrabold tracking-tight">{title}</span>
          <span className="text-[11px]">
            {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        </div>
        {purpose && <div className="text-[11px] mt-0.5">{purpose}</div>}
      </div>

      {back && (
        <button
          onClick={() => (back.onClick ? back.onClick() : back.to && navigate(back.to))}
          className="btn-outline mb-5 py-1.5 text-[12px]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {back.label}
        </button>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[30px] font-extrabold tracking-tight leading-[1.1]">{title}</h1>
          {purpose && (
            <p className="text-[14px] text-muted-foreground mt-1.5 max-w-[70ch]">{purpose}</p>
          )}
        </div>
        {/* Export sits with the page's own actions, in the same place on
            every screen, so it never has to be hunted for. */}
        {(actions || !noExport) && (
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap print:hidden">
            {actions}
            {!noExport && (
              <ExportMenu
                title={title}
                columns={exportData?.columns}
                rows={exportData?.rows}
                sheets={exportSheets}
                pages={exportPages}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Card ────────────────────────────────────────────────────
export function Card({
  title, subtitle, action, children, className, padded = true,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section className={cn('card-bold', padded && 'p-6', className)}>
      {(title || action) && (
        /* An unpadded panel still owes its own heading some air — without
           this the title sits against the outline and reads as a mistake. */
        <div className={cn(
          'flex items-start justify-between gap-3',
          padded ? 'mb-5' : 'px-5 pt-5 pb-4',
        )}>
          <div className="min-w-0">
            {title && <h2 className="text-[18px] font-bold tracking-tight leading-tight">{title}</h2>}
            {subtitle && <p className="text-[12.5px] text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          {action && <div className="flex-shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// ─── Stat ────────────────────────────────────────────────────
/** A single number with its label. No gradients, no icon chrome. */
export function Stat({
  label, value, sub, tone = 'neutral', onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'positive' | 'negative';
  onClick?: () => void;
}) {
  const toneClass =
    tone === 'positive' ? 'text-green-600 dark:text-green-400'
      : tone === 'negative' ? 'text-bss-red'
        : 'text-foreground';
  const Tag: any = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={cn(
        'text-left',
        onClick && 'group hover:opacity-80 transition-opacity cursor-pointer',
      )}
    >
      <div className="text-[11px] uppercase tracking-[0.1em] text-muted-foreground font-bold">
        {label}
      </div>
      <div className={cn('text-[28px] font-extrabold leading-tight mt-1.5 tabular-nums', toneClass)}>
        {value}
      </div>
      {sub && <div className="text-[11.5px] text-muted-foreground mt-1">{sub}</div>}
    </Tag>
  );
}

// ─── Empty state ─────────────────────────────────────────────
/** A page with nothing on it yet still gets a proper centrepiece: a big
 *  question and one obvious thing to press. */
export function EmptyState({
  title, hint, action,
}: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-16 px-6">
      <p className="text-[26px] font-extrabold tracking-tight leading-tight">{title}</p>
      {hint && (
        <p className="text-[14px] text-muted-foreground mt-2.5 max-w-[46ch] mx-auto">{hint}</p>
      )}
      {action && <div className="mt-7 flex justify-center">{action}</div>}
    </div>
  );
}

// ─── Next step ───────────────────────────────────────────────
/** Tells the user what comes next, so they never have to guess. */
export function NextStep({ label, to, onClick }: { label: string; to?: string; onClick?: () => void }) {
  const navigate = useNavigate();
  return (
    <button onClick={onClick || (() => to && navigate(to))} className="btn-primary">
      {label} <ArrowRight className="w-4 h-4" />
    </button>
  );
}

// ─── Table ───────────────────────────────────────────────────
/**
 * One table treatment for the whole application: no outer chrome, no zebra,
 * a single hairline between rows, generous row height.
 */
export function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted-foreground border-b-2 border-ink-soft">
            {head}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Th({ children, align = 'left' }: { children?: ReactNode; align?: 'left' | 'right' }) {
  return (
    <th className={cn('font-bold px-5 py-3 whitespace-nowrap', align === 'right' && 'text-right')}>
      {children}
    </th>
  );
}

export function Td({
  children, align = 'left', muted, mono, className,
}: {
  children?: ReactNode;
  align?: 'left' | 'right';
  muted?: boolean;
  mono?: boolean;
  className?: string;
}) {
  return (
    <td
      className={cn(
        'px-5 py-3',
        align === 'right' && 'text-right tabular-nums',
        muted && 'text-muted-foreground',
        mono && 'font-mono text-[12px]',
        className,
      )}
    >
      {children}
    </td>
  );
}

export function Tr({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <tr
      onClick={onClick}
      className={cn(
        'border-b border-ink-soft last:border-0',
        onClick && 'hover:bg-muted/60 cursor-pointer',
      )}
    >
      {children}
    </tr>
  );
}

/** Quiet status text — colour is reserved for things that need action. */
export function Status({ value, tone }: { value: string; tone?: 'good' | 'warn' | 'bad' }) {
  return (
    <span className={cn(
      'text-[12.5px] font-medium',
      tone === 'good' && 'text-green-600 dark:text-green-400',
      tone === 'warn' && 'text-amber-600 dark:text-amber-500',
      tone === 'bad' && 'text-bss-red',
      !tone && 'text-muted-foreground',
    )}>
      {value}
    </span>
  );
}

/** Shared control styling for search boxes and selects on list pages.
 *  The outline and radius come from the global field rule, so this only
 *  sets the size. */
export const controlClass = 'px-3.5 py-2 text-[13px] text-foreground';

// ─── Section divider ─────────────────────────────────────────
export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="eyebrow mb-3">{children}</h2>;
}
