import { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, Check } from 'lucide-react';

/**
 * Pick several products from a searchable list.
 *
 * The panel is rendered in a fixed layer so it is never clipped by the
 * scrolling body of a modal, and it is anchored to the trigger: directly
 * below when there is room, otherwise directly above it. It used to be
 * placed by subtracting a fixed 220px from the trigger's top, which left
 * it floating over unrelated fields whenever the real panel was shorter.
 */

const MAX_PANEL = 260;
const MIN_PANEL = 150;
const GAP = 4;

interface Position {
  left: number;
  width: number;
  maxHeight: number;
  /** Anchored by its top edge (opening down) or its bottom edge (opening up). */
  top?: number;
  bottom?: number;
}

export function ProductMultiSelect({ products, selected, onChange, inp, placeholder = 'Select products...' }: {
  products: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  /** The host form's input styling, so the trigger matches its neighbours. */
  inp: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [pos, setPos] = useState<Position | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const place = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - GAP * 2;
    const above = r.top - GAP * 2;

    // Prefer opening downward — that is where the eye expects it. Only flip
    // when there is genuinely not enough room and more space exists above.
    const openUp = below < MIN_PANEL && above > below;
    const room = Math.max(MIN_PANEL, openUp ? above : below);

    setPos({
      left: r.left,
      width: r.width,
      maxHeight: Math.min(MAX_PANEL, room),
      ...(openUp
        // Anchoring the bottom edge keeps the panel touching the trigger
        // whatever height it ends up being.
        ? { bottom: window.innerHeight - r.top + GAP }
        : { top: r.bottom + GAP }),
    });
  }, []);

  // Keep the panel with its trigger while the form behind it scrolls.
  useEffect(() => {
    if (!open) return;
    place();
    const onScroll = () => place();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open, place]);

  function handleToggleOpen() {
    if (open) { setOpen(false); return; }
    place();
    setSearch('');
    setOpen(true);
  }

  return (
    <div className="relative">
      <button ref={btnRef} type="button" onClick={handleToggleOpen}
        className="select-trigger !w-full">
        <span className={selected.length === 0 ? 'text-muted-foreground' : ''}>
          {selected.length === 0
            ? placeholder
            : `${selected.length} product${selected.length > 1 ? 's' : ''} selected`}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && pos && (
        <>
          <div className="fixed inset-0 z-[1050]" onClick={() => setOpen(false)} />
          <div
            className="select-menu !p-0 flex flex-col overflow-hidden"
            style={{
              left: pos.left, width: pos.width, maxHeight: pos.maxHeight,
              ...(pos.top !== undefined ? { top: pos.top } : { bottom: pos.bottom }),
            }}
          >
            <div className="p-2 border-b border-ink-soft">
              <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Products"
                className="w-full px-2 py-1 text-xs rounded border border-ink-soft bg-card  focus:outline-none" />
            </div>
            <div className="overflow-y-auto flex-1">
              {filtered.map((p) => (
                <div key={p.id} onClick={() => toggle(p.id)}
                  className="flex items-center gap-2.5 px-3 py-2 hover:bg-muted cursor-pointer">
                  <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center flex-shrink-0 ${
                    selected.includes(p.id) ? 'bg-bss-red border-bss-red' : 'border-gray-300 dark:border-gray-500'}`}>
                    {selected.includes(p.id) && <Check className="w-2.5 h-2.5 text-white" />}
                  </div>
                  <span className="text-xs ">{p.name}</span>
                </div>
              ))}
              {filtered.length === 0 && (
                <div className="px-3 py-3 text-xs text-muted-foreground text-center">
                  {products.length === 0 ? 'No products set up yet' : 'No products match'}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
