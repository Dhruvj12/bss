import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * THE DIALOGUE
 *
 * One shell for every popup in the application, so a form that opens over the
 * page looks like the page it opened over: the same 2px ink outline, the same
 * red lip beneath it, the same heading scale.
 *
 * Before this each dialogue carried its own shell, which is how they drifted
 * — different radii, different headers, and a blue-tinted Tailwind grey in
 * dark mode where every other surface was black.
 *
 * The footer is pinned so the primary action never scrolls out of reach on a
 * long form, and the body is the only part that scrolls.
 */

export function Modal({
  open = true, title, subtitle, onClose, children, footer, width = 760, closeOnBackdrop = true,
}: {
  open?: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Pinned to the bottom, outside the scrolling area. */
  footer?: ReactNode;
  width?: number;
  closeOnBackdrop?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 scrim"
      onMouseDown={(e) => { if (closeOnBackdrop && e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="card-bold w-full max-h-[90vh] flex flex-col overflow-hidden"
        style={{ maxWidth: width }}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b-2 border-ink-soft flex-shrink-0">
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold tracking-tight leading-tight">{title}</h2>
            {subtitle && <p className="text-[12.5px] text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            title="Close"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto min-h-0 flex-1">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t-2 border-ink-soft flex items-center justify-end gap-2.5 flex-wrap flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** The label above a field, at the one size every dialogue uses. */
export const modalLabel = 'block text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground mb-1.5';

/** A field inside a dialogue. The outline itself comes from the base layer. */
export const modalField = 'w-full px-3 py-2 text-[13px]';
