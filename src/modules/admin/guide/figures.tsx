import {
  Figure, Panel, Field, Btn, Chip, Line, Callout, Ring, Frame, Arrow, Note, Label, Zoom, Shell,
  RED, GREEN,
} from './figureKit';

/**
 * THE FIGURES
 *
 * One per idea. Each is drawn to match the screen it describes, then
 * annotated: a ring round the control in question, arrows for what leads to
 * what, numbered markers keyed to the steps written beside it, and a zoom
 * inset wherever the detail matters more than the position.
 */

// ─── 1. How the business is shaped ───────────────────────────

export function FigHierarchy() {
  return (
    <Figure
      viewBox="0 0 840 330"
      caption={
        <>
          <strong>Everything hangs off this.</strong> A vertical belongs to one entity, and a
          product belongs to one vertical — so a product's entity is never entered, it is
          inherited. This is why targets, performance and every filter can roll up on their own:
          the shape of the business is recorded once, here.
        </>
      }
    >
      <Label x={20} y={24} bold size={13}>The Hierarchy — Set Up Once, In This Order</Label>

      {[
        { x: 20, n: 1, t: 'Company', s: 'Your letterhead' },
        { x: 220, n: 2, t: 'Entity', s: 'The company you trade as' },
        { x: 420, n: 3, t: 'Vertical', s: 'A business line inside it' },
        { x: 620, n: 4, t: 'Product / Service', s: 'What that line sells' },
      ].map((b) => (
        <g key={b.t}>
          <Panel x={b.x} y={56} w={180} h={74} lip={b.n === 2} />
          <Callout x={b.x + 18} y={54} n={b.n} />
          <Label x={b.x + 40} y={88} bold size={13}>{b.t}</Label>
          <Label x={b.x + 16} y={110} size={10.5} dim>{b.s}</Label>
        </g>
      ))}

      <Arrow x1={204} y1={93} x2={216} y2={93} />
      <Arrow x1={404} y1={93} x2={416} y2={93} />
      <Arrow x1={604} y1={93} x2={616} y2={93} />

      <Ring cx={310} cy={93} rx={104} ry={48} />
      <Note x={310} y={168} anchor="middle">One Entity Is The Default</Note>
      <Label x={310} y={186} anchor="middle" size={10.5} dim>
        It is pre-selected in Set Targets and in the product form
      </Label>

      <Frame x={20} y={214} w={800} h={96} />
      <Note x={36} y={236}>WHY THE ORDER MATTERS</Note>
      <Label x={36} y={258} size={11.5}>
        A vertical cannot be created before its entity exists, and a product cannot be created
      </Label>
      <Label x={36} y={276} size={11.5}>
        before its vertical does. Set them up out of order and the dropdowns you need will be
      </Label>
      <Label x={36} y={294} size={11.5}>
        empty. Admin → Guided Setup walks the whole chain in the right sequence.
      </Label>
    </Figure>
  );
}

// ─── 2. The screen you are always looking at ─────────────────

export function FigAnatomy() {
  return (
    <Figure
      caption={
        <>
          Every screen is built the same way, so the furniture never moves. Learn it once and
          the rest of the application is just different content in the same frame.
        </>
      }
    >
      <Shell active="Performance" page="Performance › Set Targets">
        <Label x={300} y={72} bold size={15}>Set Targets</Label>
        <Label x={300} y={90} size={10.5} dim>Plan quotes, purchase orders, sales and collection</Label>
        <Panel x={300} y={106} w={520} h={90} />
        <Line x={318} y={132} w={200} strong />
        <Line x={318} y={150} w={320} />
        <Line x={318} y={166} w={260} />
      </Shell>

      <Callout x={78} y={126} n={1} />
      <Callout x={300} y={22} n={2} />
      <Callout x={286} y={72} n={3} />
      <Callout x={286} y={150} n={4} />

      <Ring cx={75} cy={182} rx={68} ry={26} />
      <Note x={20} y={232} size={10.5}>Sub-modules appear only</Note>
      <Note x={20} y={246} size={10.5}>for the section you are in</Note>

      <Zoom from={{ x: 792, y: 30 }} x={560} y={250} w={260} h={110} title="Topbar, magnified">
        <circle cx={592} cy={300} r={12} fill="none" stroke="currentColor" strokeWidth={2} strokeOpacity={0.4} />
        <Label x={584} y={304} size={10}>🔍</Label>
        <circle cx={628} cy={300} r={12} fill="none" stroke="currentColor" strokeWidth={2} strokeOpacity={0.4} />
        <Label x={620} y={304} size={10}>🌙</Label>
        <circle cx={664} cy={300} r={12} fill={RED} />
        <Label x={690} y={296} size={10.5} bold>Admin User</Label>
        <Label x={690} y={310} size={9.5} dim>Signed in as</Label>
        <Label x={576} y={332} size={9.5} dim>Search · Light or dark · You</Label>
      </Zoom>
    </Figure>
  );
}

// ─── 3. The one filter, used everywhere ──────────────────────

export function FigFilter() {
  return (
    <Figure
      viewBox="0 0 840 360"
      caption={
        <>
          The same filter sits on the Dashboard, Promised vs Actual, Reports, Products,
          Quotations and Collections — and it <strong>remembers</strong>. Narrow to one
          salesperson on the Dashboard, move to Performance, and you are still looking at that
          salesperson.
        </>
      }
    >
      <Label x={20} y={22} bold size={12.5}>At Rest — One Line</Label>
      <Panel x={20} y={34} w={800} h={54} />
      <Note x={40} y={64} size={10}>VIEWING</Note>
      <Label x={98} y={65} bold size={12}>Company Wide</Label>
      <Label x={196} y={65} size={11} dim>· All Time</Label>
      <Btn x={700} y={48} w={104} label="Drill Down" />
      <Ring cx={752} cy={61} rx={62} ry={22} />
      <Arrow x1={752} y1={92} x2={470} y2={128} bend={40} />
      <Note x={560} y={116}>Press to open</Note>

      <Label x={20} y={152} bold size={12.5}>Opened — The Whole Hierarchy</Label>
      <Panel x={20} y={164} w={800} h={120} />

      {[
        { x: 44, l: 'Viewing', v: 'Company Wide', dark: true },
        { x: 214, l: 'Entities', v: 'All Entities' },
        { x: 384, l: 'Vertical', v: 'All Verticals' },
        { x: 554, l: 'Salespersons', v: 'Anyone' },
      ].map((c, i) => (
        <g key={c.l}>
          <text x={c.x} y={200} fontSize={9} fontWeight={800} fill="currentColor" opacity={0.7}>
            {c.l.toUpperCase()}
          </text>
          {c.dark
            ? <Btn x={c.x} y={208} w={132} label={c.v} tone="dark" />
            : <Field x={c.x} y={208} w={132} value={c.v} />}
          {i < 3 && <Arrow x1={c.x + 140} y1={221} x2={c.x + 162} y2={221} color="currentColor" />}
        </g>
      ))}

      <line x1={706} y1={186} x2={706} y2={266} stroke="currentColor" strokeWidth={2} strokeOpacity={0.3} />
      <text x={722} y={200} fontSize={9} fontWeight={800} fill="currentColor" opacity={0.7}>PERIOD</text>
      <Field x={722} y={208} w={80} value="All Time" />

      <Ring cx={110} cy={221} rx={80} ry={26} />
      <Note x={44} y={302} size={11}>Black while it is your scope — press it to come back out</Note>

      <Frame x={706} y={186} w={110} h={80} />
      <Note x={762} y={302} anchor="middle" size={11}>Period is separate</Note>
      <Label x={762} y={318} anchor="middle" size={10} dim>it cuts across every level</Label>

      <Arrow x1={640} y1={276} x2={608} y2={244} bend={-14} />
      <Note x={648} y={280} size={10.5}>Custom Date Range adds From / To</Note>
    </Figure>
  );
}

// ─── 4. Setting targets ──────────────────────────────────────

export function FigTargets() {
  return (
    <Figure
      viewBox="0 0 840 424"
      caption={
        <>
          All four target types walk the same path, so there is one thing to learn. You never
          see more than one question at a time, and the running total beside it means you can
          see what you have promised without leaving the step you are on.
        </>
      }
    >
      <Label x={20} y={22} bold size={13}>Period → Entity → Vertical → Its Own Steps → Save</Label>

      {['Sales Totality', 'Meetings', 'Channel Partners', 'Sales Break Up'].map((t, i) => (
        <Chip key={t} x={20 + i * 122} y={36} w={112} label={t} active={i === 0} />
      ))}
      <Callout x={26} y={36} n={1} />

      {/* Progress rail */}
      {['Quotations', 'Purchase Orders', 'Sales', 'Collection', 'Review'].map((s, i) => (
        <g key={s}>
          <rect
            x={20 + i * 164} y={84} width={152} height={6} rx={3}
            fill={i === 0 ? RED : i < 0 ? GREEN : 'currentColor'}
            fillOpacity={i === 0 ? 1 : 0.18}
          />
          <text
            x={20 + i * 164} y={106} fontSize={10} fontWeight={i === 0 ? 800 : 600}
            fill="currentColor" opacity={i === 0 ? 1 : 0.6}
          >
            {s}
          </text>
        </g>
      ))}
      <Callout x={30} y={72} n={2} />

      {/* The step */}
      <Panel x={20} y={122} w={556} h={252} />
      <Label x={44} y={158} bold size={17}>Quotation Targets</Label>
      <Label x={44} y={178} size={11} dim>How much do you promise to quote, and across how many?</Label>

      <Note x={44} y={204} size={9.5}>NEW CUSTOMERS</Note>
      <Field x={44} y={230} w={150} label="Average Quote Value" value="3,00,000" ring />
      <Field x={210} y={230} w={150} label="Expected Number" value="30" ring />
      <Label x={378} y={224} size={9.5} dim>PROMISED QUOTE VALUE</Label>
      <Label x={378} y={248} bold size={17}>₹90,00,000</Label>
      <Label x={378} y={266} size={9.5} dim>Average × Number</Label>
      <Arrow x1={366} y1={243} x2={376} y2={243} />
      <Callout x={540} y={243} n={3} />

      <Note x={44} y={296} size={9.5}>EXISTING CUSTOMERS</Note>
      <Field x={44} y={318} w={150} />
      <Field x={210} y={318} w={150} />
      <Label x={44} y={364} size={10.5} dim>Planned separately — the business rule, not a preference</Label>

      {/* Summary */}
      <Panel x={594} y={122} w={226} h={252} lip={false} />
      <Note x={612} y={150} size={9.5}>THIS VERTICAL&apos;S PLAN</Note>
      {[
        ['Quotations', '₹90,00,000'],
        ['Purchase Orders', '₹0'],
        ['Sales', '₹0'],
        ['Collection', '₹0'],
      ].map((r, i) => (
        <g key={r[0]}>
          <Label x={612} y={184 + i * 30} size={10.5} bold={i === 0} dim={i > 0}>{r[0]}</Label>
          <Label x={802} y={184 + i * 30} anchor="end" size={10.5} bold={i === 0} dim={i > 0}>{r[1]}</Label>
        </g>
      ))}
      <line x1={612} y1={314} x2={802} y2={314} stroke="currentColor" strokeWidth={2} strokeOpacity={0.25} />
      <Note x={612} y={338} size={9.5}>TOTAL PROMISED</Note>
      <Label x={802} y={340} anchor="end" bold size={14}>₹90,00,000</Label>
      <Callout x={594} y={122} n={4} />

      <Btn x={664} y={390} w={156} label="Save & Plan Next" tone="primary" />
      <Callout x={648} y={403} n={5} />
    </Figure>
  );
}

// ─── 5. The deal, end to end ─────────────────────────────────

export function FigPipeline() {
  const stages = [
    { s: 'Lead', d: 'Enquiry recorded' },
    { s: 'Prospect', d: 'Contact made' },
    { s: 'Approach', d: 'Meeting held' },
    { s: 'Negotiation', d: 'Quotation sent' },
    { s: 'Order', d: 'PO received' },
    { s: 'Collection', d: 'Payment due' },
  ];
  return (
    <Figure
      viewBox="0 0 840 340"
      caption={
        <>
          A lead never jumps. Each stage is reached by recording what actually happened, and the
          <strong> resolution</strong> you pick is what moves it on — which is why dragging a
          card on the Kanban still asks you to choose one.
        </>
      }
    >
      <Label x={20} y={22} bold size={13}>The Lead Journey — And What Moves It</Label>

      {stages.map((st, i) => (
        <g key={st.s}>
          <Panel x={20 + i * 136} y={44} w={120} h={62} lip={i === 5} />
          <Label x={80 + i * 136} y={70} anchor="middle" bold size={12}>{st.s}</Label>
          <Label x={80 + i * 136} y={88} anchor="middle" size={9.5} dim>{st.d}</Label>
          {i < 5 && <Arrow x1={142 + i * 136} y1={75} x2={154 + i * 136} y2={75} />}
        </g>
      ))}

      <Arrow x1={80} y1={112} x2={80} y2={140} bend={0} color="currentColor" />
      <Label x={20} y={158} size={10.5} dim>Record a call</Label>
      <Arrow x1={352} y1={112} x2={352} y2={140} color="currentColor" />
      <Label x={300} y={158} size={10.5} dim>Send a quotation</Label>
      <Arrow x1={624} y1={112} x2={624} y2={140} color="currentColor" />
      <Label x={578} y={158} size={10.5} dim>Record the PO</Label>

      <Frame x={20} y={178} w={390} h={140} />
      <Note x={38} y={202}>QUOTATIONS ARE NEVER OVERWRITTEN</Note>
      {['Original', 'R1', 'R2'].map((r, i) => (
        <g key={r}>
          <Chip x={38 + i * 90} y={216} w={78} label={r} active={i === 2} />
          {i < 2 && <Arrow x1={118 + i * 90} y1={228} x2={126 + i * 90} y2={228} color="currentColor" />}
        </g>
      ))}
      <Label x={38} y={268} size={11}>Every revision is kept and can be reopened. The</Label>
      <Label x={38} y={286} size={11}>original is always still there to be compared against.</Label>
      <Label x={38} y={304} size={11}>Accepting one is what allows a PO to be recorded.</Label>

      <Frame x={430} y={178} w={390} h={140} />
      <Note x={448} y={202}>THE ORDER, THEN THE MONEY</Note>
      <Label x={448} y={226} size={11}><tspan fontWeight={700}>PO</tspan> — what the customer has committed to</Label>
      <Label x={448} y={248} size={11}><tspan fontWeight={700}>SO</tspan> — numbered by the application, never typed</Label>
      <Label x={466} y={266} size={10.5} dim>their own reference has its own field</Label>
      <Label x={448} y={288} size={11}><tspan fontWeight={700}>Collection</tspan> — scheduled, then received</Label>
      <Label x={448} y={306} size={11}>Unpaid becomes <tspan fill={RED} fontWeight={700}>Outstanding</tspan>, then <tspan fill={RED} fontWeight={700}>Overdue</tspan></Label>
    </Figure>
  );
}

// ─── 6. Creating a lead ──────────────────────────────────────

export function FigLeadForm() {
  return (
    <Figure
      viewBox="0 0 840 350"
      caption={
        <>
          Only two fields are required. Everything else can be filled in later from the lead's
          own workspace — the form is there to get the enquiry into the system before the
          detail is known, not to interrogate the salesperson.
        </>
      }
    >
      <Panel x={140} y={16} w={560} h={318} />
      <Label x={166} y={46} bold size={14}>Create New Lead</Label>

      <Field x={166} y={70} w={240} label="Organisation *" value="Dhruv & Co" ring />
      <Field x={430} y={70} w={244} label="Contact Name *" value="Dhruv Mehta" ring />
      <Callout x={152} y={83} n={1} />

      <Field x={166} y={128} w={240} label="Phone" value="98765 43210" />
      <Field x={430} y={128} w={244} label="Email" />

      <Field x={166} y={186} w={240} label="Lead Source" value="Channel Partner" />
      <Field x={430} y={186} w={244} label="Select Channel Partner" value="—" />
      <Callout x={152} y={199} n={2} />
      <Arrow x1={406} y1={199} x2={426} y2={199} />

      <Field x={166} y={244} w={240} label="Assign Salesperson" value="Rohan Choudhary" ring />
      <Field x={430} y={244} w={244} label="Priority" value="High" />
      <Callout x={152} y={257} n={3} />

      <Field x={166} y={300} w={240} label="Next Follow-Up" value="dd / mm / yyyy" />
      <Callout x={152} y={313} n={4} />
      <Btn x={578} y={298} w={96} label="Create Lead" tone="primary" />

      <Zoom from={{ x: 300, y: 264 }} x={16} y={140} w={116} h={94} title="Assign">
        <Label x={28} y={172} size={10}>Unassigned</Label>
        <rect x={24} y={180} width={100} height={20} rx={5} fill={RED} fillOpacity={0.12} />
        <Label x={28} y={194} size={10} bold>Rohan Choudhary</Label>
        <Label x={24} y={218} size={9} dim>From Admin →</Label>
        <Label x={24} y={230} size={9} dim>Dropdowns</Label>
      </Zoom>
    </Figure>
  );
}

// ─── 7. Follow-ups ───────────────────────────────────────────

export function FigFollowUp() {
  return (
    <Figure
      viewBox="0 0 840 280"
      caption={
        <>
          A follow-up is a <strong>date and nothing else</strong>. Set one and the application
          takes responsibility for reminding you; answer the reminder and it files the note,
          updates the timeline and either clears the follow-up or moves it.
        </>
      }
    >
      <Panel x={20} y={30} w={220} h={100} />
      <Label x={40} y={58} bold size={12}>You Set A Date</Label>
      <Field x={40} y={70} w={180} label="Follow Up On" value="24 Aug 2026" ring />
      <Label x={40} y={118} size={10} dim>On the lead, or when rescheduling</Label>

      <Arrow x1={244} y1={80} x2={296} y2={80} />

      <Panel x={300} y={30} w={220} h={100} />
      <Label x={320} y={58} bold size={12}>The Day Arrives</Label>
      <Label x={320} y={80} size={11}>It appears in the calendar,</Label>
      <Label x={320} y={98} size={11}>the bell, and as a prompt</Label>
      <Label x={320} y={118} size={10} dim>Overdue ones are asked first</Label>

      <Arrow x1={524} y1={80} x2={576} y2={80} />

      <Panel x={580} y={30} w={240} h={100} lip />
      <Label x={600} y={58} bold size={12}>You Answer It</Label>
      <Btn x={600} y={70} w={92} h={24} label="Yes, I Did" />
      <Btn x={702} y={70} w={92} h={24} label="No, I Didn't" />
      <Label x={600} y={118} size={10} dim>Notes required — minimum two words</Label>

      <Frame x={20} y={162} w={800} h={100} />
      <Note x={38} y={186}>WHAT A NEW LEAD DOES NOT DO</Note>
      <Label x={38} y={210} size={11.5}>
        Creating a lead schedules <tspan fontWeight={700}>nothing</tspan>. Unless you give it a follow-up date, it will never
      </Label>
      <Label x={38} y={230} size={11.5}>
        prompt you. This is deliberate — a prompt that appears the moment a lead is created is
      </Label>
      <Label x={38} y={250} size={11.5}>
        noise, and noise is what makes people stop reading prompts altogether.
      </Label>
    </Figure>
  );
}

// ─── 8. Bulk upload ──────────────────────────────────────────

export function FigBulk() {
  const steps = ['Get Sheet', 'Fill It In', 'Upload', 'Preview & Validate', 'Import'];
  return (
    <Figure
      viewBox="0 0 840 260"
      caption={
        <>
          The same five steps for Leads, Meetings, Products / Services and Channel Partners. The
          sheet is built from <em>your</em> masters, so a salesperson or a product can only be
          picked from a list — never mistyped into a value the application will not recognise.
        </>
      }
    >
      <Label x={20} y={22} bold size={13}>Bulk Upload — Always These Five Steps</Label>
      {steps.map((s, i) => (
        <g key={s}>
          <Panel x={20 + i * 164} y={44} w={148} h={64} lip={i === 4} />
          <Callout x={38 + i * 164} y={44} n={i + 1} />
          <Label x={94 + i * 164} y={78} anchor="middle" bold size={11.5}>{s}</Label>
          {i < 4 && <Arrow x1={170 + i * 164} y1={76} x2={182 + i * 164} y2={76} />}
        </g>
      ))}
      <Label x={94} y={98} anchor="middle" size={9} dim>.xlsx with dropdowns</Label>
      <Label x={586} y={98} anchor="middle" size={9} dim>errors & duplicates flagged</Label>
      <Label x={750} y={98} anchor="middle" size={9} dim>only valid rows</Label>

      <Frame x={20} y={136} w={800} h={110} />
      <Note x={38} y={160}>NOTHING IS WRITTEN UNTIL YOU HAVE SEEN THE PREVIEW</Note>
      <Label x={38} y={186} size={11.5}>
        Rows that fail validation are listed with the reason. Rows that already exist are marked
      </Label>
      <Label x={38} y={206} size={11.5}>
        as duplicates and skipped, so re-uploading the same sheet twice does not double your data.
      </Label>
      <Label x={38} y={226} size={11.5}>
        Setting up for the first time? <tspan fontWeight={700}>Admin → Guided Setup</tspan> fills every master from one workbook.
      </Label>
    </Figure>
  );
}

// ─── 9. Promised vs Actual ───────────────────────────────────

export function FigPerformance() {
  return (
    <Figure
      viewBox="0 0 840 300"
      caption={
        <>
          This is the point of the whole application. <strong>Promised</strong> is what you
          entered in Set Targets. <strong>Actual</strong> is never typed — it is read live from
          the quotations, purchase orders, sales orders and collections your team has recorded.
          The gap between them is the answer.
        </>
      }
    >
      <Panel x={20} y={40} w={330} h={120} />
      <Note x={44} y={68} size={10}>PROMISED</Note>
      <Label x={44} y={94} bold size={13}>Entered In Set Targets</Label>
      <Label x={44} y={116} size={11} dim>Quotes · Purchase Orders · Sales · Collection</Label>
      <Label x={44} y={138} size={11} dim>Per entity, per vertical, per period</Label>

      <Panel x={490} y={40} w={330} h={120} />
      <Note x={514} y={68} size={10}>ACTUAL</Note>
      <Label x={514} y={94} bold size={13}>Read From The Modules</Label>
      <Label x={514} y={116} size={11} dim>Never typed in. Never adjusted by hand.</Label>
      <Label x={514} y={138} size={11} dim>It is whatever your team actually recorded</Label>

      <Arrow x1={354} y1={100} x2={420} y2={100} />
      <Arrow x1={486} y1={100} x2={420} y2={100} />
      <circle cx={420} cy={100} r={26} fill={RED} />
      <text x={420} y={106} fontSize={16} fontWeight={800} textAnchor="middle" fill="#fff">vs</text>

      <Frame x={20} y={190} w={800} h={94} />
      <Note x={38} y={214}>READ IT AT ANY LEVEL</Note>
      <Label x={38} y={240} size={11.5}>
        Company Wide → Entity → Vertical → Salesperson, over any period. The figures do not
      </Label>
      <Label x={38} y={262} size={11.5}>
        change when you narrow — you are simply looking at a smaller part of the same truth.
      </Label>
    </Figure>
  );
}
