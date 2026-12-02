import type { ReactNode } from 'react';

/**
 * THE FIGURE KIT
 *
 * The guide explains the application by drawing it. Each figure is an inline
 * SVG reproduction of a real screen, annotated the way you would annotate a
 * printout: numbered callouts, arrows, a ring around the control being
 * described, and a magnified inset when a detail is too small to read in
 * place.
 *
 * Drawn rather than photographed on purpose. A screenshot of this
 * application would show whatever data happened to be in it on the day it
 * was taken — usually none — and would be wrong the next time a screen
 * changes. These figures stay sharp at any size, follow the light and dark
 * themes through `currentColor`, and can be corrected in a line of code.
 */

/** The brand red is the same in both themes, so annotations use it directly. */
export const RED = '#DC2626';
export const GREEN = '#16a34a';

// ─── The frame ───────────────────────────────────────────────

export function Figure({
  caption, viewBox = '0 0 840 400', minWidth = 660, children,
}: {
  /** What the reader should take away, not what they can already see. */
  caption: ReactNode;
  viewBox?: string;
  minWidth?: number;
  children: ReactNode;
}) {
  return (
    <figure className="my-8">
      <div className="card-quiet p-4 overflow-x-auto">
        <svg viewBox={viewBox} className="w-full text-foreground" style={{ minWidth }} role="img">
          {children}
        </svg>
      </div>
      <figcaption className="text-[12.5px] text-muted-foreground mt-3 max-w-[76ch]">
        {caption}
      </figcaption>
    </figure>
  );
}

// ─── Pieces of a screen ──────────────────────────────────────

/** A panel, drawn the way the application draws one: outline plus red lip. */
export function Panel({
  x, y, w, h, title, rx = 12, lip = true, dim = false,
}: {
  x: number; y: number; w: number; h: number;
  title?: string; rx?: number; lip?: boolean; dim?: boolean;
}) {
  return (
    <g opacity={dim ? 0.42 : 1}>
      {lip && <rect x={x} y={y + 4} width={w} height={h} rx={rx} fill={RED} />}
      <rect
        x={x} y={y} width={w} height={h} rx={rx}
        style={{ fill: 'hsl(var(--card))' }}
        stroke="currentColor" strokeWidth={2}
      />
      {title && (
        <text x={x + 16} y={y + 26} fontSize={14} fontWeight={700} fill="currentColor">
          {title}
        </text>
      )}
    </g>
  );
}

/** A line of body text, suggested rather than spelled out. */
export function Line({ x, y, w, strong }: { x: number; y: number; w: number; strong?: boolean }) {
  return (
    <rect
      x={x} y={y} width={w} height={strong ? 7 : 5} rx={3}
      fill="currentColor" fillOpacity={strong ? 0.55 : 0.22}
    />
  );
}

/** A form field. */
export function Field({
  x, y, w, label, value, ring,
}: {
  x: number; y: number; w: number; label?: string; value?: string;
  /** Draw the red focus ring, for the field being talked about. */
  ring?: boolean;
}) {
  return (
    <g>
      {label && (
        <text x={x} y={y - 6} fontSize={9.5} fontWeight={700} fill="currentColor" opacity={0.75}>
          {label.toUpperCase()}
        </text>
      )}
      <rect
        x={x} y={y} width={w} height={26} rx={7}
        fill="none" stroke={ring ? RED : 'currentColor'}
        strokeWidth={2} strokeOpacity={ring ? 1 : 0.3}
      />
      {value
        ? <text x={x + 9} y={y + 17} fontSize={11} fill="currentColor">{value}</text>
        : <Line x={x + 9} y={y + 11} w={Math.min(w - 26, 80)} />}
    </g>
  );
}

/** A button. `tone` decides whether it is the primary action. */
export function Btn({
  x, y, w = 96, h = 26, label, tone = 'outline',
}: {
  x: number; y: number; w?: number; h?: number; label: string;
  tone?: 'primary' | 'outline' | 'dark';
}) {
  const fill = tone === 'primary' ? RED : tone === 'dark' ? 'currentColor' : 'none';
  const text = tone === 'outline' ? 'currentColor' : '#fff';
  return (
    <g>
      <rect
        x={x} y={y} width={w} height={h} rx={7}
        fill={fill} stroke={tone === 'outline' ? 'currentColor' : 'none'} strokeWidth={2}
      />
      <text
        x={x + w / 2} y={y + h / 2 + 4} fontSize={11} fontWeight={700}
        textAnchor="middle" fill={text}
      >
        {label}
      </text>
    </g>
  );
}

/** A label chip — a stage, a status, a tab. */
export function Chip({
  x, y, w = 78, label, active,
}: { x: number; y: number; w?: number; label: string; active?: boolean }) {
  return (
    <g>
      <rect
        x={x} y={y} width={w} height={24} rx={12}
        fill={active ? RED : 'none'}
        stroke="currentColor" strokeWidth={active ? 0 : 1.5} strokeOpacity={0.35}
      />
      <text
        x={x + w / 2} y={y + 16} fontSize={10.5} fontWeight={700} textAnchor="middle"
        fill={active ? '#fff' : 'currentColor'}
      >
        {label}
      </text>
    </g>
  );
}

// ─── Annotation ──────────────────────────────────────────────

/** A numbered marker, keyed to the numbered list beside the figure. */
export function Callout({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={12} fill={RED} />
      <text x={x} y={y + 4.5} fontSize={12} fontWeight={800} textAnchor="middle" fill="#fff">
        {n}
      </text>
    </g>
  );
}

/** A ring drawn round the thing being described. */
export function Ring({
  cx, cy, rx, ry,
}: { cx: number; cy: number; rx: number; ry: number }) {
  return (
    <ellipse
      cx={cx} cy={cy} rx={rx} ry={ry}
      fill="none" stroke={RED} strokeWidth={2.5} strokeDasharray="7 5"
    />
  );
}

/** A box drawn round a region being described. */
export function Frame({
  x, y, w, h, rx = 10,
}: { x: number; y: number; w: number; h: number; rx?: number }) {
  return (
    <rect
      x={x} y={y} width={w} height={h} rx={rx}
      fill={RED} fillOpacity={0.06} stroke={RED} strokeWidth={2.5} strokeDasharray="7 5"
    />
  );
}

/**
 * An arrow. The head is drawn as a triangle rather than an SVG marker so
 * that many figures can sit on one page without colliding over marker ids.
 */
export function Arrow({
  x1, y1, x2, y2, bend = 0, color = RED, dashed,
}: {
  x1: number; y1: number; x2: number; y2: number;
  /** Sideways bow, in pixels. Positive bends one way, negative the other. */
  bend?: number;
  color?: string;
  dashed?: boolean;
}) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  // The control point sits off the midpoint, perpendicular to the line.
  const cx = mx - (dy / len) * bend;
  const cy = my + (dx / len) * bend;

  // The head points along the tangent at the end of the curve.
  const tx = x2 - cx;
  const ty = y2 - cy;
  const tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl;
  const uy = ty / tl;
  const size = 9;
  const bx = x2 - ux * size;
  const by = y2 - uy * size;
  const px = -uy * (size * 0.55);
  const py = ux * (size * 0.55);

  return (
    <g>
      <path
        d={`M ${x1} ${y1} Q ${cx} ${cy} ${bx} ${by}`}
        fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round"
        strokeDasharray={dashed ? '6 5' : undefined}
      />
      <polygon
        points={`${x2},${y2} ${bx + px},${by + py} ${bx - px},${by - py}`}
        fill={color}
      />
    </g>
  );
}

/** A short piece of annotation text. */
export function Note({
  x, y, children, anchor = 'start', size = 11.5, color,
}: {
  x: number; y: number; children: ReactNode;
  anchor?: 'start' | 'middle' | 'end'; size?: number; color?: string;
}) {
  return (
    <text
      x={x} y={y} fontSize={size} fontWeight={700} textAnchor={anchor}
      fill={color || RED}
    >
      {children}
    </text>
  );
}

/** Plain caption text inside a figure. */
export function Label({
  x, y, children, anchor = 'start', size = 11.5, bold, dim,
}: {
  x: number; y: number; children: ReactNode;
  anchor?: 'start' | 'middle' | 'end'; size?: number; bold?: boolean; dim?: boolean;
}) {
  return (
    <text
      x={x} y={y} fontSize={size} fontWeight={bold ? 700 : 500} textAnchor={anchor}
      fill="currentColor" opacity={dim ? 0.62 : 1}
    >
      {children}
    </text>
  );
}

/**
 * A magnified detail, connected back to where it came from — the equivalent
 * of holding a lens over one corner of the screen.
 */
export function Zoom({
  from, x, y, w, h, title, children,
}: {
  /** The point on the screen this detail was taken from. */
  from: { x: number; y: number };
  x: number; y: number; w: number; h: number;
  title?: string;
  children: ReactNode;
}) {
  return (
    <g>
      <Arrow x1={from.x} y1={from.y} x2={x + w / 2} y2={y - 6} bend={18} dashed />
      <rect
        x={x} y={y} width={w} height={h} rx={12}
        style={{ fill: 'hsl(var(--card))' }} stroke={RED} strokeWidth={2.5}
      />
      {title && (
        <text x={x + 12} y={y + 20} fontSize={10} fontWeight={800} fill={RED}>
          {title.toUpperCase()}
        </text>
      )}
      {children}
    </g>
  );
}

// ─── Shell scaffolding, reused by most screen figures ────────

/** The application chrome: sidebar, topbar, and the centred page column. */
export function Shell({
  active, page, children,
}: { active: string; page?: string; children?: ReactNode }) {
  const NAV = ['Performance', 'Leads & CRM', 'Order Processing', 'Collections', 'Details', 'Admin'];
  return (
    <g>
      {/* Sidebar */}
      <rect x={0} y={0} width={150} height={400} rx={0} fill="currentColor" fillOpacity={0.03} />
      <line x1={150} y1={0} x2={150} y2={400} stroke="currentColor" strokeOpacity={0.25} strokeWidth={2} />
      <rect x={14} y={14} width={26} height={26} rx={8} fill={RED} />
      <text x={27} y={32} fontSize={13} fontWeight={800} textAnchor="middle" fill="#fff">B</text>
      <text x={48} y={26} fontSize={10.5} fontWeight={800} fill="currentColor">BSS Sales</text>
      <text x={48} y={37} fontSize={10.5} fontWeight={800} fill={RED}>Cultivator</text>

      {NAV.map((n, i) => {
        const y = 62 + i * 30;
        const on = n === active;
        return (
          <g key={n}>
            {on && <rect x={8} y={y - 13} width={134} height={26} rx={8} fill="currentColor" />}
            <circle cx={22} cy={y} r={4} fill={on ? '#fff' : RED} opacity={on ? 1 : 0.85} />
            <text
              x={34} y={y + 4} fontSize={10.5} fontWeight={on ? 800 : 600}
              fill={on ? 'hsl(var(--background))' : 'currentColor'}
            >
              {n}
            </text>
          </g>
        );
      })}

      {/* Topbar */}
      <line x1={150} y1={40} x2={840} y2={40} stroke="currentColor" strokeOpacity={0.25} strokeWidth={2} />
      <text x={166} y={25} fontSize={10.5} fontWeight={700} fill="currentColor" opacity={0.7}>
        {page || active}
      </text>
      <rect x={700} y={10} width={72} height={21} rx={7} fill={RED} />
      <text x={736} y={24.5} fontSize={9.5} fontWeight={800} textAnchor="middle" fill="#fff">New Lead</text>
      <circle cx={792} cy={20} r={10} fill="none" stroke="currentColor" strokeWidth={2} strokeOpacity={0.35} />
      <circle cx={818} cy={20} r={10} fill={RED} />

      {children}
    </g>
  );
}
