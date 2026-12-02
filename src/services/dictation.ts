// ═══════════════════════════════════════════════════════════════
// VOICE DICTATION — speak a note instead of typing it
// ───────────────────────────────────────────────────────────────
// Every Notes field in the application carries a microphone. Press it,
// talk, and the words appear in the box while you are still speaking.
// Typing keeps working exactly as before — dictation only ever appends.
//
// Two engines, picked automatically:
//
//   Gemini      the configured engine. The microphone is recorded in
//               short slices and each slice is transcribed as it closes,
//               so text lands a few seconds behind the voice.
//   Browser     used when no Gemini key is configured. Chrome and Edge
//               transcribe on the fly with no key at all.
//
// Neither engine stores audio: a slice is transcribed and discarded.
// ═══════════════════════════════════════════════════════════════

/** Where the Gemini key is kept when it is pasted into Admin rather than built in. */

const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_URL = (key: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`;

/** How long each recorded slice runs before it is sent off to be transcribed. */
const SLICE_MS = 4000;

const TRANSCRIBE_PROMPT =
  'Transcribe this audio exactly as spoken, in the language spoken. ' +
  'Return only the transcript with normal punctuation and capitalisation. ' +
  'Do not translate, summarise, explain, or add any commentary. ' +
  'If the audio contains no speech, return nothing at all.';

// ─── The key ─────────────────────────────────────────────────

/* Resolved in one place, so the key is read the same way everywhere. */
export { geminiApiKey, setGeminiApiKey, keyIsBuiltIn } from './geminiKey';
import { geminiApiKey } from './geminiKey';

// ─── Which engine will run ───────────────────────────────────

type SpeechRecognitionCtor = new () => any;

const browserRecognition = (): SpeechRecognitionCtor | null => {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

export type DictationEngine = 'gemini' | 'browser' | 'none';

export function dictationEngine(): DictationEngine {
  if (geminiApiKey()) return 'gemini';
  if (browserRecognition()) return 'browser';
  return 'none';
}

/** Why the microphone is not offered, in words a user can act on. */
export function dictationUnavailableReason(): string {
  return 'Voice dictation needs a Gemini API key — add one in Admin → Company — or a browser that supports speech recognition, such as Chrome or Edge.';
}

// ─── The running session ─────────────────────────────────────

export interface DictationHandlers {
  /** A finished phrase, ready to be appended to the field. */
  onText: (text: string) => void;
  /** Words heard but not yet settled. Shown greyed beneath the field. */
  onInterim?: (text: string) => void;
  onError: (message: string) => void;
  /** Raised when the engine stops by itself. */
  onEnd?: () => void;
}

export interface DictationSession {
  stop: () => void;
}

/** Start dictating. The returned session is stopped by pressing the mic again. */
export async function startDictation(h: DictationHandlers): Promise<DictationSession> {
  return geminiApiKey() ? startGemini(h) : startBrowser(h);
}

// ─── Gemini ──────────────────────────────────────────────────

/**
 * Record in slices and transcribe each one as it closes.
 *
 * A WebM/Opus stream is only decodable from its very first byte, so a slice
 * cannot simply be a chunk of one long recording — each slice is its own
 * short recording, started the instant the previous one stopped.
 */
async function startGemini(h: DictationHandlers): Promise<DictationSession> {
  const key = geminiApiKey();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

  let stopped = false;
  let recorder: MediaRecorder | null = null;
  let sliceTimer: number | undefined;
  // Transcripts are appended in the order they were spoken, never in the
  // order the network happened to answer.
  let queue: Promise<void> = Promise.resolve();

  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
    .find((t) => MediaRecorder.isTypeSupported(t)) || '';

  const runSlice = () => {
    if (stopped) return;
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    recorder = rec;

    rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
      // Anything shorter than a syllable is silence between phrases.
      if (blob.size > 2000) {
        queue = queue.then(async () => {
          try {
            const text = await transcribeWithGemini(blob, key);
            if (text) h.onText(text);
          } catch (err) {
            h.onError(err instanceof Error ? err.message : 'Could not reach Gemini.');
          }
        });
      }
      runSlice(); // straight into the next slice, so nothing is missed
    };

    rec.start();
    sliceTimer = window.setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, SLICE_MS);
  };

  runSlice();
  h.onInterim?.('Listening…');

  return {
    stop() {
      stopped = true;
      window.clearTimeout(sliceTimer);
      h.onInterim?.('');
      // Stopping flushes whatever was said in the slice still running.
      if (recorder && recorder.state === 'recording') recorder.stop();
      queue = queue.then(() => { stream.getTracks().forEach((t) => t.stop()); h.onEnd?.(); });
    },
  };
}

/** Send one recorded slice to Gemini and return what it heard. */
export async function transcribeWithGemini(audio: Blob, key: string): Promise<string> {
  const base64 = await blobToBase64(audio);
  const res = await fetch(GEMINI_URL(key), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: TRANSCRIBE_PROMPT },
          { inline_data: { mime_type: audio.type.split(';')[0] || 'audio/webm', data: base64 } },
        ],
      }],
      // Transcription is not a creative task.
      generationConfig: { temperature: 0 },
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    if (res.status === 400 && detail.includes('API_KEY')) throw new Error('That Gemini API key was rejected.');
    throw new Error(`Gemini refused the recording (${res.status}).`);
  }

  const body = await res.json();
  const text: string = body?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text || '').join('') || '';
  return text.trim();
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the recording.'));
    reader.onload = () => {
      const url = String(reader.result || '');
      resolve(url.slice(url.indexOf(',') + 1)); // strip the data: prefix
    };
    reader.readAsDataURL(blob);
  });
}

// ─── Browser speech recognition ──────────────────────────────

async function startBrowser(h: DictationHandlers): Promise<DictationSession> {
  const Ctor = browserRecognition();
  if (!Ctor) throw new Error(dictationUnavailableReason());

  const rec = new Ctor();
  rec.lang = 'en-IN';
  rec.continuous = true;
  rec.interimResults = true;

  let stopped = false;

  rec.onresult = (event: any) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const said = result[0]?.transcript || '';
      if (result.isFinal) h.onText(said.trim());
      else interim += said;
    }
    h.onInterim?.(interim.trim());
  };

  rec.onerror = (event: any) => {
    if (event.error === 'no-speech' || event.error === 'aborted') return;
    h.onError(event.error === 'not-allowed'
      ? 'Microphone access was blocked. Allow it in the browser and try again.'
      : `Dictation stopped — ${event.error}.`);
  };

  // Chrome ends the session on its own after a pause; carry straight on
  // until the user actually presses stop.
  rec.onend = () => {
    if (stopped) { h.onEnd?.(); return; }
    try { rec.start(); } catch { h.onEnd?.(); }
  };

  rec.start();

  return {
    stop() {
      stopped = true;
      h.onInterim?.('');
      try { rec.stop(); } catch { /* already stopped */ }
    },
  };
}

// ─── Appending ───────────────────────────────────────────────

/** Join dictated words onto what is already in the box, spacing sensibly. */
export function appendDictated(existing: string, addition: string): string {
  const add = addition.trim();
  if (!add) return existing;
  if (!existing.trim()) return add;
  const needsSpace = !/\s$/.test(existing);
  return existing + (needsSpace ? ' ' : '') + add;
}
