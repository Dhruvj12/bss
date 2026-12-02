import type { ReactNode } from 'react';

/**
 * AN ANNOTATED SCREENSHOT
 *
 * A real capture of a real screen, with the annotation drawn over it in SVG
 * rather than burned into the image: numbered callouts, a ring round the
 * control being discussed, highlight boxes and short labels.
 *
 * Keeping the annotation separate from the picture is what makes it usable —
 * it stays crisp at any zoom, it can be corrected without retaking the shot,
 * and the words in it remain real text rather than pixels.
 *
 * Positions are given in percentages of the image, so a re-capture at a
 * different size does not move every marker.
 *
 * The one rule the layout enforces: a numbered marker never sits on top of
 * the thing it is pointing at. It is placed against the edge of the ring or
 * box it belongs to, and a bare point gets a dot on the spot with the number
 * held above it on a leader.
 */

export const RED = '#DC2626';

export interface Mark {
  /** A numbered marker, keyed to the steps written beside the figure. */
  n?: number;
  /** Percentage across and down the image. The point being described. */
  x: number;
  y: number;
  /** Draw a ring this many percent wide and tall, centred on x,y. */
  ring?: [number, number];
  /** Draw a box: width and height in percent, with x,y its top-left. */
  box?: [number, number];
  /** A short label, placed beside the marker. */
  label?: string;
  /** Which side of the target the marker sits on. */
  place?: 'right' | 'left' | 'above' | 'below';
}

/** How far a bare point holds its number off the spot it marks, in percent. */
const LEAD = 4;

/** The rectangle a mark is about, in percent: [left, top, width, height]. */
function target(m: Mark): [number, number, number, number] {
  if (m.box) return [m.x, m.y, m.box[0], m.box[1]];
  if (m.ring) return [m.x - m.ring[0] / 2, m.y - m.ring[1] / 2, m.ring[0], m.ring[1]];
  /* A bare point keeps a leader's worth of clearance on every side, so the
     number lands beside the spot rather than on it. */
  return [m.x - LEAD, m.y - LEAD, LEAD * 2, LEAD * 2];
}

/** The far end of a bare point's leader, on whichever side the number sits. */
function leader(m: Mark): [number, number] {
  switch (m.place ?? 'above') {
    case 'right': return [m.x + LEAD, m.y];
    case 'left': return [m.x - LEAD, m.y];
    case 'below': return [m.x, m.y + LEAD];
    default: return [m.x, m.y - LEAD];
  }
}

/** Where the marker goes, and how it is shifted so it clears the target. */
function seat(m: Mark): { left: number; top: number; transform: string } {
  const [l, t, w, h] = target(m);
  const place = m.place ?? (m.box || m.ring ? 'left' : 'above');
  switch (place) {
    case 'right': return { left: l + w, top: t + h / 2, transform: 'translate(8%, -50%)' };
    case 'below': return { left: l + w / 2, top: t + h, transform: 'translate(-50%, 25%)' };
    case 'above': return { left: l + w / 2, top: t, transform: 'translate(-50%, -125%)' };
    default: return { left: l, top: t + h / 2, transform: 'translate(-108%, -50%)' };
  }
}

export function Shot({
  src, alt, marks = [], caption,
}: {
  src: string;
  alt: string;
  marks?: Mark[];
  caption?: ReactNode;
}) {
  return (
    <figure className="my-8">
      <div className="card-quiet p-2">
        <div className="relative">
          <img
            src={src}
            alt={alt}
            /* The real dimensions, so the box is reserved before the bytes
               arrive and the annotation layer never lands on a collapsed
               figure. Every capture is taken at the same viewport. */
            width={1568}
            height={652}
            decoding="async"
            className="w-full h-auto rounded-xl block"
          />

          {/* The annotation layer, in the image's own coordinate space. */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {marks.map((m, i) => {
              const bare = !m.box && !m.ring;
              return (
                <g key={i}>
                  {m.box && (
                    <rect
                      x={m.x} y={m.y} width={m.box[0]} height={m.box[1]}
                      rx={1.2}
                      fill={RED} fillOpacity={0.07}
                      stroke={RED} strokeWidth={0.35} strokeDasharray="1.2 0.8"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {m.ring && (
                    <ellipse
                      cx={m.x} cy={m.y} rx={m.ring[0] / 2} ry={m.ring[1] / 2}
                      fill="none" stroke={RED} strokeWidth={0.4} strokeDasharray="1.4 1"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {/* A bare point marks its own spot, and the number is held
                      clear of it on a short leader. */}
                  {bare && (
                    <>
                      <line
                        x1={m.x} y1={m.y} x2={leader(m)[0]} y2={leader(m)[1]}
                        stroke={RED} strokeWidth={0.35}
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle cx={m.x} cy={m.y} r={0.5} fill={RED} />
                    </>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Numbers and labels sit in normal flow so their text never
              stretches with the viewBox. */}
          {marks.map((m, i) => {
            if (!m.n && !m.label) return null;
            const s = seat(m);
            return (
              <div
                key={`l${i}`}
                className="absolute flex items-center gap-1.5 pointer-events-none"
                style={{ left: `${s.left}%`, top: `${s.top}%`, transform: s.transform }}
              >
                {m.n !== undefined && (
                  <span className="w-6 h-6 rounded-full bg-bss-red text-white text-[12px] font-extrabold flex items-center justify-center shadow-md flex-shrink-0 ring-2 ring-white">
                    {m.n}
                  </span>
                )}
                {m.label && (
                  <span className="px-2 py-0.5 rounded-md bg-bss-red text-white text-[11px] font-bold whitespace-nowrap shadow-md">
                    {m.label}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {caption && (
        <figcaption className="text-[12.5px] text-muted-foreground mt-3 max-w-[76ch]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
