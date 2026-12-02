import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import {
  startDictation, appendDictated, dictationEngine, dictationUnavailableReason,
  type DictationSession,
} from '@/services/dictation';
import { toast } from 'sonner';

/**
 * A Notes box you can either type into or talk into.
 *
 * The microphone sits in the corner of the field and never takes it over:
 * dictation only ever appends to what is already there, and the caret,
 * selection and normal typing behave exactly as they did before.
 *
 * Used for every Notes field in the application — lead, meeting, quotation,
 * PO, SO, collection, follow-up, channel partner and resolution notes — so
 * that dictating is the same gesture everywhere.
 */

// ─── The microphone itself ───────────────────────────────────

/**
 * Drop this beside any existing textarea that cannot be replaced wholesale.
 * `value`/`onChange` are the same pair the textarea already uses.
 */
export function MicButton({
  value, onChange, className = '', title = 'Dictate With Voice',
}: {
  value: string;
  onChange: (next: string) => void;
  className?: string;
  title?: string;
}) {
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const session = useRef<DictationSession | null>(null);
  // The live value is kept in a ref so that transcripts arriving a second
  // apart always append to the newest text, not to a stale copy.
  const latest = useRef(value);
  latest.current = value;

  const engine = dictationEngine();
  const available = engine !== 'none';

  useEffect(() => () => { session.current?.stop(); }, []);

  async function toggle() {
    if (listening) {
      session.current?.stop();
      session.current = null;
      setListening(false);
      return;
    }
    if (!available) { toast.error(dictationUnavailableReason()); return; }

    setStarting(true);
    try {
      session.current = await startDictation({
        onText: (text) => {
          latest.current = appendDictated(latest.current, text);
          onChange(latest.current);
        },
        onError: (message) => toast.error(message),
        onEnd: () => setListening(false),
      });
      setListening(true);
    } catch (err) {
      toast.error(err instanceof Error
        ? (err.name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow it in the browser and try again.'
          : err.message)
        : 'Could not start dictation.');
    } finally {
      setStarting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={available
        ? (listening ? 'Stop Dictating' : `${title}${engine === 'gemini' ? ' (Gemini)' : ''}`)
        : dictationUnavailableReason()}
      aria-pressed={listening}
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${
        listening
          ? 'bg-bss-red text-white'
          : 'text-muted-foreground hover:text-foreground hover:bg-muted'
      } ${!available ? 'opacity-40' : ''} ${className}`}
    >
      {starting ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
        : listening ? <Square className="w-3 h-3" fill="currentColor" />
          : <Mic className="w-3.5 h-3.5" />}
      {listening && <span className="text-[10px]">Listening</span>}
    </button>
  );
}

// ─── The whole field ─────────────────────────────────────────

export function NotesField({
  value, onChange, rows = 3, placeholder = 'Type Or Dictate…',
  className = '', label, required, autoFocus, id,
}: {
  value: string;
  onChange: (next: string) => void;
  rows?: number;
  placeholder?: string;
  /** The host screen's own input styling, so the box matches its neighbours. */
  className?: string;
  label?: string;
  required?: boolean;
  autoFocus?: boolean;
  id?: string;
}) {
  return (
    <div>
      {label && (
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={id} className="block text-[10.5px] text-muted-foreground uppercase tracking-wider font-medium">
            {label}{required && <span className="text-bss-red ml-0.5">*</span>}
          </label>
          <MicButton value={value} onChange={onChange} />
        </div>
      )}
      <div className="relative">
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={rows}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className={`${className} resize-y ${label ? '' : 'pr-9'}`}
        />
        {/* With no label there is nowhere else to put the microphone, so it
            tucks into the corner of the box. */}
        {!label && (
          <div className="absolute top-1 right-1">
            <MicButton value={value} onChange={onChange} />
          </div>
        )}
      </div>
    </div>
  );
}
