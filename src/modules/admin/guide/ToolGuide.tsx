import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FigHierarchy, FigAnatomy, FigFilter, FigTargets,
  FigPipeline, FigLeadForm, FigBulk, FigPerformance,
} from './figures';
import { Shot } from './Shot';
import { BookOpen, ArrowRight } from 'lucide-react';

/**
 * THE TOOL GUIDE
 *
 * What the application is for, and how to run it end to end. Written for
 * someone who has never opened it: the order things must be set up in, what
 * each screen is asking, and — for every one of them — why it matters. The
 * figures mix annotated screenshots of the running application (Shot.tsx)
 * with drawn diagrams for the ideas a photograph cannot show (figureKit.tsx).
 */

// ─── Small pieces of the guide's own furniture ───────────────

function Chapter({ id, n, title, lead, children }: {
  id: string; n: number; title: string; lead: string; children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-6 pt-10 first:pt-0">
      <div className="flex items-baseline gap-3">
        <span className="text-[13px] font-extrabold text-bss-red tabular-nums">
          {String(n).padStart(2, '0')}
        </span>
        <h2 className="text-[24px] font-extrabold tracking-tight leading-tight">{title}</h2>
      </div>
      <p className="text-[14.5px] text-muted-foreground mt-2 max-w-[76ch]">{lead}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** The numbered steps, keyed to the markers in the figure beside them. */
function Steps({ items }: { items: Array<{ t: string; d: string }> }) {
  return (
    <ol className="space-y-3.5 my-6">
      {items.map((s, i) => (
        <li key={s.t} className="flex gap-3.5">
          <span className="w-6 h-6 rounded-full bg-bss-red text-white text-[12px] font-extrabold flex items-center justify-center flex-shrink-0 mt-0.5">
            {i + 1}
          </span>
          <div className="min-w-0">
            <div className="text-[14px] font-bold">{s.t}</div>
            <p className="text-[13.5px] text-muted-foreground mt-0.5 max-w-[74ch]">{s.d}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Why the thing just described is worth doing properly. */
function Why({ children }: { children: ReactNode }) {
  return (
    <div className="card-quiet border-l-[6px] border-l-bss-red p-5 my-6">
      <div className="eyebrow mb-2">Why It Matters</div>
      <p className="text-[13.5px] max-w-[74ch] leading-relaxed">{children}</p>
    </div>
  );
}

/** A jump to the screen being described, so the guide is usable while working. */
function GoTo({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(to)} className="btn-outline my-2 py-1.5 text-[12.5px]">
      {label} <ArrowRight className="w-3.5 h-3.5" />
    </button>
  );
}

const CHAPTERS = [
  { id: 'what', label: 'What This Tool Does' },
  { id: 'shape', label: 'The Shape Of Your Business' },
  { id: 'setup', label: 'Setting It Up, In Order' },
  { id: 'screen', label: 'Reading Any Screen' },
  { id: 'targets', label: 'Promising The Numbers' },
  { id: 'leads', label: 'Getting Work In' },
  { id: 'deal', label: 'Running A Deal' },
  { id: 'gates', label: 'What Moves A Deal On' },
  { id: 'tabs', label: 'Every Tab, Explained' },
  { id: 'done', label: 'Finishing A Deal' },
  { id: 'followups', label: 'The Calendar' },
  { id: 'meetings', label: 'Meetings, And Being Held To Them' },
  { id: 'bulk', label: 'Moving Data In Bulk' },
  { id: 'performance', label: 'Reading The Result' },
  { id: 'audit', label: 'Putting Something Back' },
  { id: 'daily', label: 'A Day In The Tool' },
];

export function ToolGuide() {
  const [open, setOpen] = useState<string>('what');
  void open;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)] gap-8 items-start">
      {/* Contents — sticky, so the reader never loses their place */}
      <nav className="card-quiet p-4 lg:sticky lg:top-2">
        <div className="eyebrow mb-3">Contents</div>
        <ul className="space-y-1">
          {CHAPTERS.map((c, i) => (
            <li key={c.id}>
              <a
                href={`#${c.id}`}
                onClick={() => setOpen(c.id)}
                className="flex gap-2 text-[12.5px] font-semibold py-1.5 hover:text-bss-red transition-colors"
              >
                <span className="text-muted-foreground tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0">{c.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 divide-y-2 divide-ink-soft">
        {/* ── 01 ── */}
        <Chapter
          id="what" n={1}
          title="What This Tool Does"
          lead="It answers one question, every day, at any level of the business: what did we promise, and what have we actually done?"
        >
          <p className="text-[14px] max-w-[76ch] leading-relaxed">
            Everything else exists to make that answer trustworthy. You record what you promised
            in <strong>Set Targets</strong>. Your team records what really happened as they work —
            calls, meetings, quotations, purchase orders, sales orders and payments. The
            application never asks anyone to type in a result twice, and never lets anyone type
            an actual figure by hand. Because of that, <strong>Promised vs Actual</strong> can be
            trusted, and so can every roll-up beneath it.
          </p>
          <Why>
            Most sales systems fail because the numbers in them are typed by the person being
            measured. Here the actual figures are a by-product of doing the work — they come from
            the quotation that was raised and the payment that was banked. Nobody has to be
            honest about their numbers, because nobody enters them.
          </Why>
        </Chapter>

        {/* ── 02 ── */}
        <Chapter
          id="shape" n={2}
          title="The Shape Of Your Business"
          lead="Three levels, set up once. Everything the application can total, filter or compare depends on getting these right."
        >
          <FigHierarchy />
          <Steps items={[
            { t: 'Company', d: 'Your name, address, GSTIN and logo. This is what appears on quotations and in the footer of every email the application sends.' },
            { t: 'Entities', d: 'The legal companies you actually trade as. Most businesses have one; some have several. Mark one as the Default and it is pre-selected everywhere, so the common case takes no clicks.' },
            { t: 'Verticals', d: 'The business lines inside an entity — the way you would naturally split your sales meeting. Targets and performance are planned and read at this level.' },
            { t: 'Products / Services', d: 'What a vertical sells, with a master price. The entity is never asked for: a product inherits it through its vertical.' },
          ]} />
          <Why>
            This is the spine. A target is set per entity per vertical; performance rolls a
            vertical into an entity and entities into the company; the filter on every screen is
            these same three levels. Get the hierarchy wrong and every number above it is
            reported against the wrong thing — and it cannot be fixed by editing a report.
          </Why>
          <GoTo to="/admin?tab=entities" label="Open Entities" />
        </Chapter>

        {/* ── 03 ── */}
        <Chapter
          id="setup" n={3}
          title="Setting It Up, In Order"
          lead="Each step needs the one before it. Done in sequence this is about twenty minutes; done out of sequence you will meet empty dropdowns."
        >
          <Steps items={[
            { t: 'Company', d: 'Admin → Company. Name and address are enough to begin.' },
            { t: 'Entities', d: 'Admin → Entities. Add each trading company, then press Set As Default Entity on the main one.' },
            { t: 'Verticals', d: 'Admin → Verticals. Each belongs to an entity you just created.' },
            { t: 'Products / Services', d: 'Admin → Products. Pick the vertical, set the master price. The price is required because quotations start from it — but it can be changed on any individual quotation without touching the master.' },
            { t: 'Salespersons', d: 'Admin → Dropdowns → Salespersons. Until someone is here, no lead can be assigned to anyone and the salesperson filter has nothing to filter by.' },
            { t: 'Or try it with the example first', d: 'Admin → Demo Data fills the whole tool with fifteen deals spread across every stage, the team and targets behind them, and the money that closed them — so you can see how it all behaves before entering anything of your own. The same screen empties it again.' },
            { t: 'Payment Terms', d: 'Admin → Payment Terms. Your credit periods, e.g. 30-40-30. These generate the collection schedule automatically once an order is placed.' },
            { t: 'Targets', d: 'Admin → Set Targets. What you are promising, per entity and vertical. Nothing on Promised vs Actual has a left-hand side until this is done. It is its own tab under Admin, beside Configuration and the Audit Log.' },
          ]} />
          <Why>
            The order is not bureaucracy — it is the hierarchy in action. A vertical cannot exist
            without its entity, and a product cannot exist without its vertical. If you would
            rather not do it screen by screen, <strong>Admin → Guided Setup</strong> walks the
            whole chain in sequence, and can fill every master from a single workbook.
          </Why>
          <GoTo to="/admin?tab=setup" label="Open Guided Setup" />
        </Chapter>

        {/* ── 04 ── */}
        <Chapter
          id="screen" n={4}
          title="Reading Any Screen"
          lead="The furniture never moves. Learn the frame once and every screen becomes familiar."
        >
          <FigAnatomy />
          <Shot
            src="/guide/dashboard.jpg"
            alt="The Dashboard, showing scorecards and Promised vs Actual"
            marks={[
              { n: 1, x: 0.6, y: 13.5, box: [14.4, 51], place: 'below' },
              { n: 2, x: 15, y: 0.5, box: [84.5, 9.5], place: 'left' },
              { n: 3, x: 41, y: 17.5, place: 'right' },
              { n: 4, x: 23.5, y: 51.5, ring: [10, 13], place: 'right' },
            ]}
            caption={<>The real Dashboard. <strong>1</strong> the six sections, with Performance
              opened to show the two readings inside it. <strong>2</strong> the topbar — date, search,
              theme. There is no profile or sign-out, because there is no login. <strong>3</strong> the
              page title. <strong>4</strong> the scorecards, each one a link to the module behind it.
              The percentage under each figure compares the period on screen against the span of equal
              length immediately before it — here, 30 days against the 30 before them.</>}
          />
          <Steps items={[
            { t: 'The sidebar — six sections', d: 'Performance (the Dashboard and Promised Vs Actual), Leads & CRM, Order Processing, Collections, Details (Reports and the Heat Map), and Admin. Sub-modules appear only for the section you are inside, so you are never shown twenty choices at once. There is no sign-in and no profile: this is a tool inside your own application, so it has no separate account to manage.' },
            { t: 'The topbar', d: 'Where you are, today\'s date, search, the light/dark switch, your notifications and you. New Lead is here on every screen because it is the one thing you might need at any moment.' },
            { t: 'The page title', d: 'Every screen states the one question it answers, directly beneath its name. If you are unsure what a screen is for, that line is the answer.' },
            { t: 'The content column', d: 'Stacked panels, centred, one idea each. A panel with a red lip beneath it is something you can act on.' },
          ]} />
          <Why>
            Consistency is what makes an application learnable by people who did not attend the
            training. If the New Lead button is in the same place on every screen, nobody has to
            remember where it is.
          </Why>
        </Chapter>

        {/* ── 05 ── */}
        <Chapter
          id="targets" n={5}
          title="Promising The Numbers"
          lead="Set Targets is where the left-hand side of every comparison comes from. It is a guided flow — one question at a time, never a wall of fields."
        >
          <FigTargets />
          <Shot
            src="/guide/set-targets.jpg"
            alt="Set Targets, on its first step, under Admin"
            marks={[
              { n: 1, x: 19.1, y: 27, box: [33.8, 5], place: 'right' },
              { n: 2, x: 19.1, y: 36.3, box: [76.7, 39.5], place: 'left' },
              { n: 3, x: 26.5, y: 67.4, ring: [15, 7.5], place: 'right' },
              { n: 4, x: 92.8, y: 80.9, ring: [8, 7], place: 'left' },
            ]}
            caption={<>Set Targets is its own tab under Admin, beside Configuration and the Audit
              Log. <strong>1</strong> the four target types. <strong>2</strong> the first
              step — every other period is worked out from the one you choose here, so a number is
              only ever entered once. <strong>3</strong> the period itself. <strong>4</strong> Next
              walks Period → Entity → Vertical and then that type&rsquo;s own steps.</>}
          />
          <Steps items={[
            { t: 'Pick the target type', d: 'Sales Totality (quotes, POs, sales, collection), Meetings (calls, meetings, emails), Channel Partners (partners signed and met), or Sales Break Up — which is a report, not a form: it totals what the others planned.' },
            { t: 'Walk the path', d: 'Period → Entity → Vertical, then that type\'s own steps. All three planning tabs use exactly this path, so learning one teaches the others.' },
            { t: 'Enter what you promise', d: 'Where the business calculates a figure, it is calculated: average quote value × expected number of quotes gives the promised quotation value. You never do that arithmetic yourself. New and existing customers are always planned separately.' },
            { t: 'Watch the running total', d: 'The panel beside the step keeps a live count of everything promised for this vertical. Nothing is saved until you reach Review.' },
            { t: 'Save & Plan Next Vertical', d: 'Saves and returns you straight to the vertical list, ready for the next one. This is the loop the whole screen is built around — plan a vertical, save, plan the next.' },
          ]} />
          <Why>
            A target entered in any period covers every other period automatically — enter a
            month and the quarter and the year are implied, not re-entered. Add a Grow % and each
            following period steps up on its own. That is why you only ever type a number once.
          </Why>
          <GoTo to="/admin?tab=set_targets" label="Open Set Targets" />
        </Chapter>

        {/* ── 06 ── */}
        <Chapter
          id="leads" n={6}
          title="Getting Work In"
          lead="A lead is an enquiry. Create it in seconds, fill in the detail later — the point is that nothing is ever lost because a form was too long to bother with."
        >
          <FigLeadForm />
          <Shot
            src="/guide/leads.jpg"
            alt="The Leads list"
            marks={[
              { n: 1, x: 28.5, y: 49.6, ring: [14, 8], place: 'right' },
              { n: 2, x: 60.7, y: 49.6, ring: [12, 6.5], place: 'right' },
              { n: 3, x: 92.3, y: 49.6, ring: [7, 6.5], place: 'left' },
              { n: 4, x: 92, y: 21.5, ring: [8, 6], place: 'below' },
            ]}
            caption={<>Six leads exist here but five are shown — the sixth is a completed deal and has
              left the pipeline. <strong>1</strong> who, owned by whom, at which stage.
              <strong> 2</strong> when it next falls due, red once overdue. <strong>3</strong> the last
              resolution recorded. <strong>4</strong> Export, in the same place on every screen.</>}
          />
          <Steps items={[
            { t: 'Organisation and contact name', d: 'The only two required fields. Everything else can wait.' },
            { t: 'Where it came from', d: 'Pick the Lead Source. Choose Channel Partner and a second dropdown appears to say which one — that link is what makes partner performance measurable later.' },
            { t: 'Assign a salesperson', d: 'Who owns this lead. This is what every salesperson filter, report and performance view reads. A lead left unassigned belongs to nobody and will not appear when anyone filters by name.' },
            { t: 'Next follow-up, if you know it', d: 'Leave it blank and the lead will never prompt you. Set a date and the application takes over the reminding.' },
            { t: 'Phone and email answer for themselves', d: 'Every phone box in the application is fixed to +91 and takes ten digits — paste a number with the country code and it is trimmed for you. Every email box checks the address is one before it will save. A GSTIN is fifteen characters, and Company Details will not save a half-typed one.' },
          ]} />
          <Why>
            Duplicate detection runs as you type the organisation name. If the same company is
            already on file you are told before you create a second record — which is what keeps
            one customer from appearing as three in the reports.
          </Why>
          <GoTo to="/leads" label="Open Leads" />
        </Chapter>

        {/* ── 07 ── */}
        <Chapter
          id="deal" n={7}
          title="Running A Deal"
          lead="From first call to final payment, inside one workspace per lead. Each stage is reached by recording what actually happened."
        >
          <FigPipeline />
          <Shot
            src="/guide/pipeline.jpg"
            alt="The pipeline board"
            marks={[
              { n: 1, x: 34.3, y: 43.4, box: [13.5, 21.5], place: 'below' },
              { n: 2, x: 78.9, y: 43.4, box: [14.2, 11.8], place: 'below' },
            ]}
            caption={<>The same leads as a board. <strong>1</strong> one card per deal, showing owner,
              products, last resolution and next follow-up. <strong>2</strong> dragging a card asks for
              a resolution — and the gates below still apply, so a card can spring back.</>}
          />
          <Steps items={[
            { t: 'Open the lead', d: 'Everything about it lives in one place: overview, timeline, meetings, correspondence, quotations, orders, collection and outstanding. Tabs appear as the deal earns them — a lead with no quotation has no Orders tab.' },
            { t: 'Record what happened', d: 'A call, a meeting, an email. Each one is filed to the timeline and updates the resolution, which is what advances the stage. Every Notes field has a microphone — dictate instead of typing.' },
            { t: 'Quote', d: 'Prices come from the product master and can be overridden on the quotation. Revising creates R1, R2, R3 — the original is never overwritten and can always be reopened.' },
            { t: 'Record the purchase order', d: 'Against the accepted quotation. This is the commitment, and it is what turns the deal into an order.' },
            { t: 'Issue the sales order', d: 'The SO number is generated by the application. If the customer has their own reference, it goes in its own field and never displaces the generated one.' },
            { t: 'Collect', d: 'Your payment terms generate the schedule. What is scheduled and unpaid is Outstanding; once its date passes it is Overdue. Recording a payment reduces the balance.' },
          ]} />
          <Why>
            The stage is never something a salesperson simply sets. It is the consequence of a
            resolution they chose after something real happened — which is why dragging a card
            across the Kanban still asks for one. A pipeline you can move without evidence is a
            pipeline nobody can forecast from.
          </Why>
          <GoTo to="/crm" label="Open The Pipeline" />
        </Chapter>


        {/* ── 08 ── */}
        <Chapter
          id="gates" n={8}
          title="What Moves A Deal On"
          lead="A lead never jumps a stage because somebody said so. It moves when the work that stage exists for has actually been done and recorded."
        >
          <p className="text-[14px] max-w-[76ch] leading-relaxed">
            Every screen that can move a lead — the board, the resolution popup, Record A Call —
            asks the same rules, so they cannot disagree. If the work is not done the resolution is
            still recorded, because the call really happened; the lead simply stays where it is and
            you are told exactly what would move it.
          </p>

          <div className="card-quiet p-5 my-6 overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted-foreground border-b-2 border-ink-soft">
                  <th className="font-bold px-3 py-3">Move</th>
                  <th className="font-bold px-3 py-3">What must be true first</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Lead → Prospect', 'Nothing. Worth pursuing is a judgement, not a record.'],
                  ['Prospect → Approach', 'All four qualification questions answered.'],
                  ['Approach → Negotiation', 'A quotation recorded — and Quote Sent chosen. Demo Completed never advances.'],
                  ['Negotiation → Order', 'A quotation marked Accepted.'],
                  ['Order → Collection', 'A sales order issued and marked Delivered.'],
                  ['Collection → Done', 'The money actually in, or the collection closed by hand.'],
                ].map(([a, b]) => (
                  <tr key={a} className="border-b border-ink-soft last:border-0">
                    <td className="px-3 py-3 font-bold whitespace-nowrap">{a}</td>
                    <td className="px-3 py-3">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Shot
            src="/guide/qualification.jpg"
            alt="A lead at Prospect, with the qualification incomplete"
            marks={[
              { n: 1, x: 38, y: 31.9, ring: [13, 6], place: 'below' },
              { n: 2, x: 31.9, y: 81.4, ring: [24, 6.5], place: 'right' },
              { n: 3, x: 90.6, y: 43.9, ring: [8.5, 5.5], place: 'below' },
            ]}
            caption={<>This lead cannot reach Approach. <strong>1</strong> it sits at Prospect.
              <strong> 2</strong> the qualification is open and marked <em>Required before Approach</em>{' '}
              — at Lead stage it is not asked at all, because there is nothing honest to answer with
              yet. <strong>3</strong> Record A Call still works; the call is filed, the stage holds.</>}
          />

          <Steps items={[
            { t: 'Answer the qualification at Prospect', d: 'Budget, Authority, Need and Timeline. The bar turns green at four of four, and Approach opens.' },
            { t: 'Raise a quotation before Quote Sent', d: 'Approach waits for a real quotation. Demo Completed is recorded — a demo is genuine progress — but it does not carry the deal on. A quotation does.' },
            { t: 'Accept a quotation before recording the PO', d: 'Negotiation waits for one of the quotes to be marked Accepted. That is the customer choosing.' },
            { t: 'Deliver before collecting', d: 'The sales order must exist and be marked Delivered before the deal reaches Collection.' },
          ]} />

          <Why>
            A pipeline you can move without evidence is a pipeline nobody can forecast from. These
            rules are what make the stage on a card mean the same thing for every salesperson — and
            therefore what makes Promised vs Actual worth reading.
          </Why>

          <p className="text-[13.5px] text-muted-foreground max-w-[74ch]">
            A second deal started from <strong>Approach+</strong> arrives already qualified: the
            customer's budget, authority, need and timeline were established on the first deal, and
            asking again would be theatre.
          </p>
        </Chapter>

        {/* ── 09 ── */}
        <Chapter
          id="tabs" n={9}
          title="Every Tab, Explained"
          lead="A lead's workspace shows only the tabs it has earned. Here is what each one is for."
        >
          <Shot
            src="/guide/quotations.jpg"
            alt="The Quotations tab, showing an original and a revision"
            marks={[
              { n: 1, x: 25.6, y: 86, ring: [12, 5.5], place: 'right' },
              { n: 2, x: 29.2, y: 95.6, ring: [6, 5], place: 'above' },
              { n: 3, x: 46.2, y: 70.1, ring: [7, 5], place: 'above' },
            ]}
            caption={<>Two quotations against one deal. <strong>1</strong> the original, now marked
              Revised — it is never overwritten and can always be reopened. <strong>2</strong> Accept
              → PO is what unlocks the Order stage. <strong>3</strong> the count on the tab: the
              revision sits underneath this one, at the reduced figure, with the original kept
              alongside it.</>}
          />

          <div className="card-quiet p-5 my-6 overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted-foreground border-b-2 border-ink-soft">
                  <th className="font-bold px-3 py-3">Tab</th>
                  <th className="font-bold px-3 py-3">Appears</th>
                  <th className="font-bold px-3 py-3">What it does</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Overview', 'Always', 'The next step for this stage, the follow-up date, the qualification from Prospect on, and Record A Call.'],
                  ['Timeline', 'Always', 'Everything that has happened, newest first, filed automatically as you work.'],
                  ['Meetings', 'From Prospect', 'Schedule a visit, then record how it went. The outcome is filed and the follow-up moved.'],
                  ['Correspondence', 'From Prospect', 'Brochures, profiles and email templates sent to this customer, with what was sent when.'],
                  ['Quotations', 'From Approach', 'Raise, revise and accept. Prices start from the product master and can be changed here.'],
                  ['Orders', 'From Negotiation', 'Record the purchase order, then issue the sales order and track it to Delivered.'],
                  ['Collection', 'From Order', 'Record payments against the order. Full payment closes the deal on its own.'],
                  ['Outstanding', 'From Order', 'What is still owed on this deal, and how old it is.'],
                  ['Notes', 'Always', 'Anything worth remembering. Every note box takes dictation.'],
                ].map(([a, b, c]) => (
                  <tr key={a} className="border-b border-ink-soft last:border-0">
                    <td className="px-3 py-3 font-bold whitespace-nowrap">{a}</td>
                    <td className="px-3 py-3 text-muted-foreground whitespace-nowrap">{b}</td>
                    <td className="px-3 py-3">{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Why>
            Tabs appear as the deal earns them, so a brand-new lead is four tabs rather than nine.
            The workspace grows with the deal instead of presenting every possibility on day one.
          </Why>
        </Chapter>

        {/* ── 10 ── */}
        <Chapter
          id="done" n={10}
          title="Finishing A Deal"
          lead="When the money is fully in, the deal is done — and it leaves the working pipeline entirely."
        >
          <Shot
            src="/guide/done-deals.jpg"
            alt="The Done Deals page"
            marks={[
              { n: 1, x: 19.1, y: 27.9, box: [76.7, 16.9], place: 'below' },
              { n: 2, x: 19.5, y: 60.4, box: [76, 9.5], place: 'left' },
              { n: 3, x: 87.4, y: 65, ring: [10, 5.5], place: 'above' },
              { n: 4, x: 93.9, y: 65, ring: [3, 4.5], place: 'below' },
            ]}
            caption={<>A finished deal. <strong>1</strong> what has completed, and what it was worth.
              <strong> 2</strong> the deal, in green, no longer described by a stage it has left.
              <strong> 3</strong> how it closed. <strong>4</strong> and the way back, if it was closed
              in error.</>}
          />

          <Steps items={[
            { t: 'Record the payments as they arrive', d: 'On the Collection tab. The balance falls as each one is banked.' },
            { t: 'The last payment closes it', d: 'When what has been received reaches the order value, the deal records Full Payment Received and completes itself. Nobody has to remember to do it.' },
            { t: 'Or close the collection by hand', d: 'When a balance is written off or settled by agreement, Close Collection finishes the deal honestly rather than pretending it was paid.' },
            { t: 'It leaves the pipeline', d: 'A completed deal disappears from Leads, the board, the calendar and the reminders — and appears under Done Deals, and against its customer marked Completed.' },
          ]} />

          <Why>
            Leaving finished business in the pipeline makes the pipeline read as busier than it is,
            and makes every forecast from it wrong. A deal that is done is no longer work.
          </Why>
          <GoTo to="/done-deals" label="Open Done Deals" />
        </Chapter>

        {/* ── 11 ── */}
        <Chapter
          id="followups" n={11}
          title="The Calendar"
          lead="Follow-Ups is a calendar in the ordinary sense — a month at rest, a week or a day when the detail matters, and a list for whoever just wants to know what is next."
        >
          <Shot
            src="/guide/calendar.jpg"
            alt="Follow-Ups, showing the month"
            marks={[
              { n: 1, x: 83.4, y: 21.5, ring: [9.5, 6], place: 'left' },
              { n: 2, x: 87.3, y: 32.1, ring: [16, 6], place: 'left' },
              { n: 3, x: 52, y: 86.3, box: [10.8, 11.8], place: 'above' },
            ]}
            caption={<>The real calendar. <strong>1</strong> Add Meeting, which books an appointment
              on any day. <strong>2</strong> month, week, day or a plain list. <strong>3</strong> a day
              with two things on it — a follow-up carrying the note somebody wrote against it, and a
              meeting. Clicking the day opens everything on it; clicking an entry opens that entry.</>}
          />
          <p className="text-[14px] max-w-[76ch] leading-relaxed">
            Two kinds of thing appear on it. A <strong>follow-up</strong> is derived: it is the date a
            lead is next due, so it moves when the lead moves and cannot be created here. A{' '}
            <strong>meeting</strong> is a real appointment with a time, and can be booked from any day
            on the grid.
          </p>
          <Steps items={[
            { t: 'Click a day', d: 'Everything on that day opens in a panel, in time order — and so does an Add Meeting button for that date.' },
            { t: 'Click an entry', d: 'It opens with a Details box. Whatever you write is saved against the thing itself — the meeting’s notes, or the lead’s follow-up note — and shows on the entry from then on. Every Details box takes dictation.' },
            { t: 'Add a meeting', d: 'Search the company by name from the dropdown; choosing one already on file fills in its contact and owner. Set the date, the time, where it is, and anything worth remembering. A company not yet on file can simply be typed.' },
            { t: 'Be reminded', d: 'A notification arrives on the morning of a meeting, and again the moment it is due to start.' },
            { t: 'Set a follow-up date', d: 'On the lead, in the create form, or when you reschedule from a prompt. Leave it blank and the lead will never prompt you.' },
          ]} />
          <Why>
            A follow-up nobody wrote anything against is just a date. Being able to open it and say
            what it is for — before the day arrives — is what turns a calendar from a list of
            obligations into something worth opening in the morning.
          </Why>
          <GoTo to="/calendar" label="Open Follow-Ups" />
        </Chapter>

        {/* ── 12 ── */}
        <Chapter
          id="meetings" n={12}
          title="Meetings, And Being Held To Them"
          lead="Once a meeting’s time has passed, the application asks whether you went — and does not take silence for an answer."
        >
          <p className="text-[14px] max-w-[76ch] leading-relaxed">
            An hour after a scheduled meeting was due to start, a question appears by itself:{' '}
            <strong>Did You Attend This Meeting?</strong> It has no close button and cannot be
            clicked past. Answer Yes or No, and write at least two words about what happened. The
            outcome is filed to the lead’s timeline and the meeting is marked Completed or Not
            Attended.
          </p>
          <Steps items={[
            { t: 'Book it', d: 'From the lead’s Meetings tab, or from any day on the calendar.' },
            { t: 'Get told', d: 'On the morning, and again when the time arrives.' },
            { t: 'Say what happened', d: 'The question arrives on its own an hour afterwards. Two words minimum, whichever way you answer. Dictate it if typing is inconvenient.' },
          ]} />
          <Why>
            A meeting nobody wrote up is worse than a meeting that never happened: the pipeline is
            still counting it as progress, and the next person to read the record has no way of
            knowing. The two-word minimum is there for the same reason — a prompt you can clear with
            one click becomes a prompt everybody clears without reading.
          </Why>
        </Chapter>

        {/* ── 09 ── */}
        <Chapter
          id="bulk" n={13}
          title="Moving Data In Bulk"
          lead="Four kinds of record can arrive by the sheet-load, and all four work the same way."
        >
          <FigBulk />
          <Steps items={[
            { t: 'Get Sheet', d: 'Downloads a real .xlsx built from your masters — salespersons, sources, products and the rest arrive as in-cell dropdowns.' },
            { t: 'Fill it in', d: 'One record per row. Because the pick-lists are built in, a value cannot be mistyped into something the application will not recognise.' },
            { t: 'Upload Excel', d: 'Back into the same panel.' },
            { t: 'Preview and validate', d: 'Every row is checked and shown to you: what will import, what failed and why, and what already exists.' },
            { t: 'Import', d: 'Only the valid, non-duplicate rows are written.' },
          ]} />
          <Why>
            Nothing is written until you have seen the preview, and duplicates are skipped rather
            than added — so uploading the same sheet twice by accident does not double your data.
          </Why>
          <GoTo to="/admin?tab=bulk" label="Open Bulk Upload" />
        </Chapter>

        {/* ── 10 ── */}
        <Chapter
          id="performance" n={14}
          title="Reading The Result"
          lead="Promised vs Actual, at whatever level you need — and the one filter that gets you there."
        >
          <FigPerformance />
          <Shot
            src="/guide/promised-vs-actual.jpg"
            alt="Promised vs Actual, on the Value Of Quotes tab"
            marks={[
              { n: 1, x: 19.1, y: 32.2, box: [76.7, 9.2], place: 'left' },
              { n: 2, x: 19.1, y: 44.8, box: [76.7, 18.1], place: 'left' },
              { n: 3, x: 19.1, y: 66.3, box: [55, 4.6], place: 'right' },
              { n: 4, x: 19.1, y: 74.2, box: [76.7, 25], place: 'left' },
            ]}
            caption={<>Read at company level, monthly basis. <strong>1</strong> the scope.
              <strong> 2</strong> the basis and the window. <strong>3</strong> the measure — quotes,
              POs, sales, collection, and the two activity streams. <strong>4</strong> promised against
              actual, split new and existing, with the variance. Nothing here is typed in.</>}
          />
          <FigFilter />
          <Steps items={[
            { t: 'Start company wide', d: 'That is the default scope on every screen that has this filter.' },
            { t: 'Press Drill Down', d: 'The filter stays one line until you need it, so it never eats the screen. Opened, it shows the whole hierarchy.' },
            { t: 'Narrow one level at a time', d: 'Entity, then vertical, then salesperson. Choosing an entity limits the verticals offered to that entity\'s own — the filter cannot be put into a state that does not exist.' },
            { t: 'Choose the period', d: 'Presets, or Custom Date Range for From / To. Period sits apart from the hierarchy because it cuts across every level of it.' },
            { t: 'Come back out', d: 'Press Company Wide. It doubles as the reset.' },
          ]} />
          <Why>
            The scope follows you between modules. Narrow to one salesperson on the Dashboard,
            move to Reports or Quotations, and you are still looking at that salesperson — so a
            question you started asking on one screen can be finished on another without setting
            the filters up again.
          </Why>
          <GoTo to="/performance" label="Open Promised Vs Actual" />
        </Chapter>

        {/* ── 15 ── */}
        <Chapter
          id="audit" n={15}
          title="Putting Something Back"
          lead="Admin → Audit Log records every action taken in the tool, and can reverse the two kinds that the application made itself."
        >
          <p className="text-[14px] max-w-[76ch] leading-relaxed">
            Most of the log is a record of things that happened in the world — a call was made, an
            email went out, a meeting was attended. Those cannot be un-happened, so nothing is
            offered. Two kinds can be put back, because the application made the change and knows
            exactly what it changed: a <strong>stage that moved</strong>, and a{' '}
            <strong>payment that was recorded</strong>. Those rows carry an <strong>Undo</strong>.
          </p>
          <Steps items={[
            { t: 'Find it', d: 'Search, filter by type, or set a From and To with a date and a time on each end — an audit trail is read to answer "what happened between these two moments".' },
            { t: 'Press Undo', d: 'You are asked to confirm first. Undoing a stage or removing a payment changes what every report downstream will say, so it is never a single click.' },
            { t: 'See what it did', d: 'The original entry is marked Undone and keeps its place. The undo is written into the log as its own entry, under your name.' },
          ]} />
          <Why>
            History is not rewritten, it is added to. A trail you can quietly edit is worth nothing
            as a trail — so the mistake stays visible, and the correction sits next to it.
          </Why>
          <GoTo to="/audit-log" label="Open Audit Log" />
        </Chapter>

        {/* ── 16 ── */}
        <Chapter
          id="daily" n={16}
          title="A Day In The Tool"
          lead="Once it is set up, the daily loop is short. This is what using it actually looks like."
        >
          <Steps items={[
            { t: 'Answer your follow-ups', d: 'They appear as soon as you open the application. Clear them before anything else — this is the part that keeps deals alive.' },
            { t: 'Log what happened', d: 'Calls, meetings and emails, on the leads they belong to. This is the only data entry the day really requires.' },
            { t: 'Move the deals that moved', d: 'Send a quotation, record a PO, issue an SO, record a payment. Each one advances its lead on its own.' },
            { t: 'Add the new enquiries', d: 'New Lead, from anywhere. Assign an owner and set a follow-up date.' },
            { t: 'Check the Dashboard', d: 'Where you stand against what you promised, this period. If it looks wrong, drill down until it does not.' },
          ]} />
          <Why>
            Everything the management side needs — targets, roll-ups, forecasts, partner
            performance — is produced from those five habits. There is no separate reporting
            exercise, and nothing to reconcile at month end, because the report was being written
            all along.
          </Why>
        </Chapter>
      </div>
    </div>
  );
}

// ─── The launcher that sits at the top of Configuration ──────

export function ToolGuideBanner({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="group w-full text-left card-bold p-6 mb-8 transition-transform hover:-translate-y-0.5"
    >
      <div className="flex items-start gap-5 flex-wrap">
        <span className="w-14 h-14 rounded-2xl border-2 border-ink flex items-center justify-center flex-shrink-0">
          <BookOpen className="w-7 h-7 text-bss-red" strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="eyebrow mb-1.5">Start Here</div>
          <h2 className="text-[22px] font-extrabold tracking-tight leading-tight">Tool Guide</h2>
          <p className="text-[14px] text-muted-foreground mt-1.5 max-w-[74ch]">
            How the whole application works, in order — what to set up first and why, how to
            plan targets, run a deal from enquiry to payment, and read the result. Eleven
            chapters, with annotated diagrams of every screen.
          </p>
        </div>
        <span className="btn-primary flex-shrink-0 mt-1">
          Read The Guide <ArrowRight className="w-4 h-4" />
        </span>
      </div>
    </button>
  );
}
