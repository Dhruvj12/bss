import {
  Children, isValidElement, useCallback, useEffect, useLayoutEffect,
  useMemo, useRef, useState, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

/**
 * THE DROPDOWN
 *
 * A browser draws a native `<select>`'s open list itself, using the operating
 * system's chrome — which is why every attempt to give that list the
 * application's outline and red edge fails. The only way to have the list
 * look like the rest of the product is to stop asking the browser to draw it.
 *
 * So this is a listbox of our own: the closed control keeps exactly the face
 * the native one had, and the open list is a panel in the theme — curved, red
 * bordered, sitting on its lip.
 *
 * It is written as a drop-in for `<select>` on purpose. It takes `<option>`
 * children, and its `onChange` hands back something shaped like a change
 * event, so a screen migrating to it changes two letters and nothing else:
 *
 *     <Select value={stage} onChange={(e) => setStage(e.target.value)}>
 *       <option value="">Any Stage</option>
 *       {stages.map((s) => <option key={s} value={s}>{s}</option>)}
 *     </Select>
 *
 * The list is rendered into a portal because many of the panels it opens
 * inside scroll or clip their overflow, and a dropdown that is cut off by its
 * own container is worse than a native one.
 */

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value?: string | number | null;
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  children?: ReactNode;
  /** Used instead of `children` when the caller already has a list. */
  options?: SelectOption[];
  className?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  title?: string;
  /** Shown when nothing is selected and no blank option was supplied. */
  placeholder?: string;
  /** Puts a search box at the top of the list. For long lists of names. */
  searchable?: boolean;
  /** What the search box says before anything is typed. */
  searchPlaceholder?: string;
  'aria-label'?: string;
}

/** Pull `<option>` elements out of whatever shape the caller passed. */
function readOptions(children: ReactNode): SelectOption[] {
  const out: SelectOption[] = [];
  const walk = (node: ReactNode) => {
    Children.forEach(node, (child) => {
      if (child === null || child === undefined || typeof child === 'boolean') return;
      if (Array.isArray(child)) { walk(child); return; }
      if (!isValidElement(child)) return;
      // Fragments and `{cond && <>…</>}` wrappers are walked through.
      if (child.type !== 'option') { walk((child.props as { children?: ReactNode }).children); return; }
      const p = child.props as { value?: string | number; children?: ReactNode; disabled?: boolean };
      const label = typeof p.children === 'string' || typeof p.children === 'number'
        ? String(p.children)
        : Children.toArray(p.children).filter((c) => typeof c === 'string' || typeof c === 'number').join('');
      out.push({ value: p.value === undefined ? label : String(p.value), label, disabled: p.disabled });
    });
  };
  walk(children);
  return out;
}

export function Select({
  value, onChange, children, options, className = '', disabled,
  required, name, id, title, placeholder, searchable, searchPlaceholder, ...rest
}: SelectProps) {
  const all = useMemo(
    () => (options && options.length ? options : readOptions(children)),
    [options, children],
  );
  const [query, setQuery] = useState('');
  const opts = useMemo(() => {
    if (!searchable || !query.trim()) return all;
    const q = query.trim().toLowerCase();
    return all.filter((o) => o.label.toLowerCase().includes(q));
  }, [all, query, searchable]);
  const current = value === null || value === undefined ? '' : String(value);
  const selected = all.find((o) => o.value === current);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; drop: boolean } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const searchRef = useRef<HTMLInputElement>(null);

  /* Where the list goes: under the control, or above it when the bottom of
     the window is closer than the list is tall. */
  const place = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    /* Scrolled out of sight — inside a dialogue body, say. A list left
       hovering over the space its control used to occupy is worse than one
       that simply closes, so it closes. */
    if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) {
      setOpen(false);
      return;
    }
    const wanted = Math.min(opts.length * 38 + 12, 288);
    const below = window.innerHeight - r.bottom;
    const drop = below >= wanted + 8 || below >= r.top;
    setRect({
      left: r.left,
      top: drop ? r.bottom + 6 : r.top - 6,
      width: r.width,
      drop,
    });
  }, [opts.length]);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onScroll = () => place();
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); } };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false);
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open, place]);

  /* Opening lands on what is already chosen, so the list starts where the
     eye expects it to. */
  useEffect(() => {
    if (!open) { setQuery(''); return; }
    const i = opts.findIndex((o) => o.value === current);
    setActive(i >= 0 ? i : 0);
    if (searchable) window.setTimeout(() => searchRef.current?.focus(), 0);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Typing in the search box narrows the list, so the highlight has to come
     back to the top or it points at a row that is no longer there. */
  useEffect(() => { setActive(0); }, [query]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const row = listRef.current.querySelector<HTMLElement>(`[data-i="${active}"]`);
    row?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const pick = (o: SelectOption) => {
    if (o.disabled) return;
    setOpen(false);
    btnRef.current?.focus();
    if (o.value !== current) onChange?.({ target: { value: o.value, name } });
  };

  const step = (d: number) => {
    setActive((i) => {
      let n = i;
      for (let k = 0; k < opts.length; k++) {
        n = (n + d + opts.length) % opts.length;
        if (!opts[n]?.disabled) return n;
      }
      return i;
    });
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); setOpen(true); }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); step(1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); return; }
    if (e.key === 'Home') { e.preventDefault(); setActive(0); return; }
    if (e.key === 'End') { e.preventDefault(); setActive(opts.length - 1); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const o = opts[active];
      if (o) pick(o);
      return;
    }
    if (e.key === 'Tab') { setOpen(false); return; }
    // Typeahead, the one native behaviour people genuinely miss.
    if (e.key.length === 1 && !searchable) {
      const now = Date.now();
      typed.current.text = now - typed.current.at > 800 ? e.key : typed.current.text + e.key;
      typed.current.at = now;
      const q = typed.current.text.toLowerCase();
      const i = opts.findIndex((o) => o.label.toLowerCase().startsWith(q));
      if (i >= 0) setActive(i);
    }
  };

  const empty = !selected;

  return (
    <>
      <button
        {...rest}
        ref={btnRef}
        type="button"
        id={id}
        title={title}
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-required={required}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKey}
        className={`select-trigger ${empty ? 'select-trigger-empty' : ''} ${className}`}
      >
        <span className="select-label">
          <span className="truncate">{selected ? selected.label : (placeholder ?? '')}</span>
          <span className="select-sizer" aria-hidden="true">
            {placeholder && <span>{placeholder}</span>}
            {all.map((o, i) => <span key={`s${i}`}>{o.label}</span>)}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 flex-shrink-0 text-bss-red transition-transform ${open ? 'rotate-180' : ''}`}
          strokeWidth={3}
        />
      </button>

      {open && rect && createPortal(
        <div
          ref={listRef}
          role="listbox"
          className="select-menu"
          style={{
            left: rect.left,
            width: rect.width,
            ...(rect.drop
              ? { top: rect.top }
              : { bottom: window.innerHeight - rect.top }),
          }}
        >
          {searchable && (
            <div className="px-1 pt-0.5 pb-1.5 sticky top-0 bg-card">
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); return; }
                  if (['ArrowDown', 'ArrowUp', 'Enter', 'Home', 'End'].includes(e.key)) {
                    onKey(e as unknown as React.KeyboardEvent);
                  }
                }}
                placeholder={searchPlaceholder || 'Search…'}
                className="w-full px-2.5 py-1.5 text-[13px]"
              />
            </div>
          )}
          {opts.length === 0 && (
            <div className="px-3 py-2.5 text-[13px] text-muted-foreground">
              {query ? 'Nothing Matches That' : 'Nothing To Choose From'}
            </div>
          )}
          {opts.map((o, i) => {
            const isSel = o.value === current;
            return (
              <div
                key={`${o.value}-${i}`}
                data-i={i}
                role="option"
                aria-selected={isSel}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
                className={[
                  'select-option',
                  i === active ? 'select-option-active' : '',
                  isSel ? 'select-option-selected' : '',
                  o.disabled ? 'select-option-disabled' : '',
                ].join(' ')}
              >
                <span className="truncate">{o.label || ' '}</span>
                {isSel && <Check className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={3} />}
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
}
