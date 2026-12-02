import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle } from 'lucide-react';

/**
 * ASKING BEFORE DOING SOMETHING THAT CANNOT BE TAKEN BACK
 *
 * The browser's own `confirm()` is a grey system box with an OK button — it
 * says nothing about what is about to happen and looks like it belongs to a
 * different application. This asks the same question in the product's own
 * voice: what will happen, and the two answers drawn as what they are.
 *
 * Nothing about it is dismissible by accident. The backdrop and Escape both
 * cancel; only the red button acts.
 */

export interface ConfirmProps {
  open: boolean;
  title: string;
  /** What will actually happen, in one line. */
  body?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Set for something destructive, so the button reads as a warning. */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function Confirm({
  open, title, body, confirmLabel = 'Yes, Continue', cancelLabel = 'Cancel',
  danger = true, onConfirm, onCancel,
}: ConfirmProps) {
  const yes = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    yes.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 scrim"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="card-bold w-full max-w-[420px] p-6"
      >
        <div className="flex items-start gap-3.5">
          <span className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
            danger ? 'bg-bss-red/10 text-bss-red' : 'bg-muted text-foreground'
          }`}>
            <AlertTriangle className="w-5 h-5" strokeWidth={2.5} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[16.5px] font-extrabold leading-tight">{title}</h2>
            {body && (
              <div className="text-[13px] text-muted-foreground mt-1.5 leading-relaxed">{body}</div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 mt-6">
          <button onClick={onCancel} className="btn-outline">
            {cancelLabel}
          </button>
          <button
            ref={yes}
            onClick={onConfirm}
            className={danger
              ? 'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-bss-red text-white hover:bg-red-700 transition-colors'
              : 'btn-primary'}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
