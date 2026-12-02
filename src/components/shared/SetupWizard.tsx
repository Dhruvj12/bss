import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDataStore } from '@/services/dataStore';
import { downloadSetupWorkbook } from '@/services/setupWorkbook';
import { toast } from 'sonner';
import { Check, ArrowRight, ArrowLeft, Download, ChevronDown } from 'lucide-react';

/**
 * Guided setup — one step on screen at a time.
 *
 * The old wizard listed all eight steps together, which read as a wall of
 * work before you had done anything. Now the wizard opens on the first
 * unfinished step, states what that step is for, and offers exactly one
 * action. The rail above shows where you are without demanding attention.
 */

export function SetupWizard({ onComplete }: { onComplete: () => void }) {
  const navigate = useNavigate();
  const store = useDataStore();

  const companyDone = !!(store.company?.company_name && store.company.company_name.trim().length > 0);
  const entityDone = (store.entities || []).length > 0;
  const vertDone = (store.verticals || []).length > 0;
  const prodDone = (store.products || []).length > 0;
  const spDone = (store.salespersons || []).length > 0;
  const ptDone = (store.paymentTerms || []).length > 0;
  const targetsDone = (store.targets || []).length > 0;
  const cpDone = (store.channels || []).length > 0;

  // Ordered by the business hierarchy: Entity → Vertical → Product, then
  // the people, then what they are working towards.
  const steps = [
    { key: 'company', short: 'Company', title: 'Your company', done: companyDone, desc: 'Name, address and tax details. Your company name automatically becomes your first entity.', cta: 'Set up company', path: '/admin?tab=company' },
    { key: 'entities', short: 'Entities', title: 'Business entities', done: entityDone, desc: 'The legal companies you trade as. If your company is the only one, this is already done.', cta: 'Set up entities', path: '/admin?tab=entities' },
    { key: 'verticals', short: 'Verticals', title: 'Verticals', done: vertDone, desc: 'The business lines inside each entity. Every product and every target hangs off a vertical.', cta: 'Set up verticals', path: '/admin?tab=verticals' },
    { key: 'products', short: 'Products', title: 'Products / Services', done: prodDone, desc: 'What each vertical sells. The entity is inherited from the vertical you choose. A price is needed because quotations start from it — it can be changed later, and on any individual quotation.', cta: 'Set up products / services', path: '/admin?tab=products' },
    { key: 'salespersons', short: 'Team', title: 'Your sales team', done: spDone, desc: 'The people who will own leads, meetings and orders.', cta: 'Add salespersons', path: '/admin?tab=dropdowns' },
    { key: 'terms', short: 'Terms', title: 'Payment terms', done: ptDone, desc: 'Credit periods used to work out when a payment becomes due. Sensible defaults are already in place.', cta: 'Review payment terms', path: '/admin?tab=payment_terms' },
    { key: 'targets', short: 'Targets', title: 'Targets', done: targetsDone, desc: 'What you promise per entity and vertical. Everything on Promised vs Actual is measured against this.', cta: 'Set targets', path: '/targets' },
    { key: 'partners', short: 'Partners', title: 'Channel partners', done: cpDone, desc: 'Partners who bring you business. Their activity is planned and measured separately from customers.', cta: 'Add channel partners', path: '/channel-partners' },
  ];

  const allDone = steps.every((s) => s.done);
  const firstOpen = steps.findIndex((s) => !s.done);
  const [index, setIndex] = useState(firstOpen === -1 ? 0 : firstOpen);
  const [fastPathOpen, setFastPathOpen] = useState(false);

  // As steps get completed elsewhere, move on to the next one that needs work.
  useEffect(() => {
    if (firstOpen !== -1 && steps[index]?.done) setIndex(firstOpen);
  }, [firstOpen]);

  const step = steps[index];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="fixed inset-0 z-[9999] bg-card overflow-y-auto">
      <div className="w-[min(560px,92%)] mx-auto py-12">
        <div className="mb-8">
          <h1 className="text-[22px] font-bold tracking-tight">Set Up Your Sales Cultivator</h1>
          <p className="text-[12.5px] text-muted-foreground mt-1">
            Eight short steps. {doneCount} of {steps.length} complete.
          </p>
        </div>

        {/* Progress rail — where you are, at a glance */}
        <div className="flex items-center gap-1 mb-8">
          {steps.map((s, i) => (
            <button
              key={s.key}
              onClick={() => setIndex(i)}
              title={s.title}
              className="flex-1 group"
            >
              <div className={`h-1 rounded-full transition-colors ${
                s.done ? 'bg-green-500' : i === index ? 'bg-bss-red' : 'bg-gray-200 '
              }`} />
              <div className={`text-[9.5px] mt-1.5 truncate transition-colors ${
                i === index ? 'text-foreground font-medium' : 'text-muted-foreground group-hover:text-muted-foreground'
              }`}>
                {s.short}
              </div>
            </button>
          ))}
        </div>

        {/* The one step you are on */}
        <div className="rounded-xl border border-ink-soft p-6">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
              Step {index + 1} of {steps.length}
            </span>
            {step.done && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-green-600 dark:text-green-400">
                <Check className="w-3 h-3" /> Done
              </span>
            )}
          </div>
          <h2 className="text-[17px] font-semibold tracking-tight">{step.title}</h2>
          <p className="text-[12.5px] text-muted-foreground mt-2 leading-relaxed">{step.desc}</p>

          <div className="flex items-center gap-2 mt-5">
            <button
              onClick={() => navigate(step.path)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-[12px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
            >
              {step.cta} <ArrowRight className="w-3.5 h-3.5" />
            </button>
            {index < steps.length - 1 && (
              <button
                onClick={() => setIndex(index + 1)}
                className="px-3 py-2 rounded-md text-[12px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                {step.done ? 'Next step' : 'Skip for now'}
              </button>
            )}
          </div>
        </div>

        {/* Move between steps */}
        <div className="flex items-center justify-between mt-4">
          <button
            onClick={() => setIndex(Math.max(0, index - 1))}
            disabled={index === 0}
            className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground disabled:opacity-0 transition-colors"
          >
            <ArrowLeft className="w-3 h-3" /> Back
          </button>
          <button
            onClick={() => setIndex(Math.min(steps.length - 1, index + 1))}
            disabled={index === steps.length - 1}
            className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground disabled:opacity-0 transition-colors"
          >
            Next <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {/* Fast path — available, not in the way */}
        <div className="mt-8 border-t border-gray-200/70  pt-4">
          <button
            onClick={() => setFastPathOpen(!fastPathOpen)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${fastPathOpen ? '' : '-rotate-90'}`} />
            Set everything up at once with a spreadsheet
          </button>
          {fastPathOpen && (
            <div className="mt-3 pl-5">
              <p className="text-[11.5px] text-muted-foreground leading-relaxed mb-3">
                One workbook with a sheet for every master, in setup order — entities, then verticals,
                then products, then the rest. Fill it in and upload it back.
              </p>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={async () => {
                    try {
                      await downloadSetupWorkbook({ companyName: store.company?.company_name });
                      toast.success('Setup workbook downloaded');
                    } catch {
                      toast.error('Could not build the workbook');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold border border-ink-soft hover:bg-muted transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Download Workbook
                </button>
                <button
                  onClick={() => navigate('/admin?tab=setup')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold border border-ink-soft hover:bg-muted transition-colors"
                >
                  Upload And Import <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Finish */}
        {allDone && (
          <div className="mt-8 text-center">
            <button
              onClick={onComplete}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-[13px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
            >
              Start Using The Application <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
