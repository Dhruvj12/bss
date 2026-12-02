import { Check } from 'lucide-react';
import type { TargetPeriod } from '@/types';

export const PERIODS: TargetPeriod[] = ['Weekly', 'Monthly', 'Quarterly', 'Yearly'];

/** The outline, radius and focus ring come from the global field rule in
 *  globals.css, so these only carry size and weight. */
export const inp = "w-full px-4 py-2.5 text-[14px]";
export const lbl = "block text-[12px] text-muted-foreground font-bold mb-1.5";

/** One numbered step of a planning workflow. */
export function Step({ n, icon: Icon, title, done, hint, children }: {
  n: number; icon: React.ElementType; title: string; done: boolean; hint?: string; children: React.ReactNode;
}) {
  return (
    <div className="card-bold p-5 mb-3">
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${done ? 'bg-green-500 text-white' : 'bg-muted text-muted-foreground'}`}>
          {done ? <Check className="w-3 h-3" /> : n}
        </div>
        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-bold">{title}</span>
        {hint && <span className="text-[10px] text-muted-foreground">· {hint}</span>}
      </div>
      {children}
    </div>
  );
}

/** The shared period context every section of Set Targets works against. */
export interface PeriodContext {
  period: TargetPeriod;
  startDate: string;
  endDate: string;
}

// ─── Calendar helpers shared by the target sections ──────────

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/** Quarters are named by the months they contain, as the business reads them. */
export const QUARTERS = [
  { label: 'Q1 — Jan, Feb, Mar', months: [0, 1, 2] },
  { label: 'Q2 — Apr, May, Jun', months: [3, 4, 5] },
  { label: 'Q3 — Jul, Aug, Sep', months: [6, 7, 8] },
  { label: 'Q4 — Oct, Nov, Dec', months: [9, 10, 11] },
];

export const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
