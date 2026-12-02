/**
 * THE DICTATION KEY
 *
 * One optional key, for one optional thing: the microphone on every Notes
 * field. With it, speech is transcribed by Google; without it, dictation
 * falls back to the browser's own speech recognition, and nothing else in
 * the application is affected.
 *
 * The build-time key wins, so a deployment can bake one in and nobody is
 * ever shown a field asking for a credential. The stored override is the
 * escape hatch for a deployment that could not set an environment variable.
 */

/* The name dictation has always used, so a key pasted before this was
   shared keeps working — and now drives the summary as well. */
const STORAGE = 'bss-gemini-api-key';

/** The key in force. Build-time first, then anything stored locally. */
export function geminiApiKey(): string {
  const built = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || '';
  if (built.trim()) return built.trim();
  try {
    return (localStorage.getItem(STORAGE) || '').trim();
  } catch {
    return '';
  }
}

/** Whether the key came from the build rather than this browser. */
export function keyIsBuiltIn(): boolean {
  return !!((import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || '').trim();
}

export function setGeminiApiKey(key: string): void {
  try {
    if (key.trim()) localStorage.setItem(STORAGE, key.trim());
    else localStorage.removeItem(STORAGE);
  } catch {
    /* A browser with storage disabled simply has no override. */
  }
}
