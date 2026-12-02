import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { loadDemoData, clearAllData } from '@/services/demoData';
import { Confirm } from '@/components/shared/Confirm';
import { FlaskConical, Download, Trash2, Info } from 'lucide-react';

/**
 * DEMO DATA
 *
 * Fills the application with a worked example so the whole tool can be tried
 * without typing a hundred records first — and empties it again afterwards.
 *
 * Both actions ask before running, because both replace what is there.
 * Configuration is never touched: resolutions, payment terms, email
 * templates, document types and the master pick-lists survive either way.
 */

const WHAT_IS_IN_IT: Array<[string, string]> = [
  ['2 entities', 'Altus Instruments and Altus Life Sciences, the first set as default'],
  ['4 verticals', 'Survey Equipment, Geospatial Software, Laboratory Instruments, Consumables'],
  ['9 products', 'Priced, with GST and HSN, spread across all four verticals'],
  ['4 salespersons', 'So every salesperson filter and roll-up has something to divide by'],
  ['15 deals', 'One at every point in the pipeline — see the table below'],
  ['2 channel partners', 'One active with a signed agreement, one still in discussion'],
  ['7 meetings', 'Written up, scheduled, and one deliberately left unanswered'],
  ['6 target plans', 'Four sales plans and two activity plans for the month in progress'],
];

const THE_FIFTEEN: Array<[string, string]> = [
  ['Lead', 'One untouched, one with an overdue follow-up'],
  ['Prospect', 'One half-qualified (the gate holds it), one fully qualified'],
  ['Approach', 'One with no quotation, one demo completed, one quotation sent'],
  ['Negotiation', 'One revised twice, one with the quote accepted'],
  ['Order', 'One in production, one delivered and ready to collect'],
  ['Collection', 'One part paid and ageing, one a single payment from closing'],
  ['Done', 'One paid in full, one closed by hand with a balance written off'],
];

export function DemoDataSection() {
  const { leads, entities } = useDataStore();
  const [confirm, setConfirm] = useState<'load' | 'clear' | null>(null);
  const [note, setNote] = useState('');

  const hasData = leads.length > 0 || entities.length > 0;

  function say(message: string) {
    setNote(message);
    window.setTimeout(() => setNote(''), 4000);
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <FlaskConical className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">Demo Data</h3>
      </div>

      <p className="text-[13px] text-muted-foreground mb-5 max-w-[76ch] leading-relaxed">
        A worked example of the whole tool: a hierarchy, a team, fifteen deals spread across every
        stage of the pipeline, the meetings and quotations behind them, and the targets they are
        measured against. Load it to try the application with something real on screen; clear it
        when you are ready to enter your own.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-bold p-5">
          <div className="eyebrow mb-3">What Gets Loaded</div>
          <dl className="space-y-2.5">
            {WHAT_IS_IN_IT.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12.5px] font-bold">{k}</dt>
                <dd className="text-[11.5px] text-muted-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="card-bold p-5">
          <div className="eyebrow mb-3">The Fifteen Deals</div>
          <dl className="space-y-2.5">
            {THE_FIFTEEN.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12.5px] font-bold">{k}</dt>
                <dd className="text-[11.5px] text-muted-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="card-quiet border-l-[6px] border-l-bss-red p-4 mt-4 max-w-[80ch]">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-bss-red flex-shrink-0 mt-0.5" />
          <div className="text-[12.5px] leading-relaxed">
            <strong className="block mb-1">Two Things To Expect</strong>
            One meeting is left past its time and unanswered on purpose, so{' '}
            <strong>Did You Attend This Meeting?</strong> appears as soon as the example loads —
            that is the feature working, not a fault. And every date is worked out from the day you
            load it, so the overdue follow-ups are always genuinely overdue.
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 mt-5 flex-wrap">
        <button onClick={() => setConfirm('load')} className="btn-primary">
          <Download className="w-3.5 h-3.5" /> Load Demo Data
        </button>
        <button
          onClick={() => setConfirm('clear')}
          disabled={!hasData}
          className="btn-outline disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear Everything
        </button>
        {note && <span className="text-[12.5px] font-bold text-green-600">{note}</span>}
      </div>

      <Confirm
        open={confirm === 'load'}
        title="Load The Demo Data?"
        body={(
          <>
            <span className="block">
              This replaces the entities, verticals, products, salespersons, leads, meetings,
              partners and targets currently in the tool with the worked example.
            </span>
            <span className="block mt-1.5">
              Your configuration is left alone — resolutions, payment terms, email templates,
              document types and the master lists all stay exactly as they are.
            </span>
          </>
        )}
        confirmLabel="Yes, Load It"
        cancelLabel="Cancel"
        onConfirm={() => { loadDemoData(); setConfirm(null); say('Demo data loaded.'); }}
        onCancel={() => setConfirm(null)}
      />

      <Confirm
        open={confirm === 'clear'}
        title="Clear Everything?"
        body={(
          <>
            <span className="block">
              Every entity, vertical, product, salesperson, lead, meeting, partner and target is
              removed. This cannot be undone.
            </span>
            <span className="block mt-1.5">
              Your configuration stays — you will be left with an empty tool that is still set up
              the way you configured it.
            </span>
          </>
        )}
        confirmLabel="Yes, Clear It All"
        cancelLabel="Keep My Data"
        onConfirm={() => { clearAllData(); setConfirm(null); say('Everything cleared.'); }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
