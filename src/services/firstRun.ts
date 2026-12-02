/**
 * Clean slate.
 *
 * The application used to ship with a demo business already loaded — entities,
 * products, a sales team, leads, meetings, channel partners. That data was
 * written into the browser's local storage the first time anyone opened the
 * app, so simply removing it from the source would not clear it from a browser
 * that had already run the old build.
 *
 * This runs once, before any store is created, and removes every key this
 * application has ever written. After it, the browser is in the same state as
 * a machine that has never opened the application.
 *
 * It is deliberately keyed to a marker rather than a version number: bump
 * MARKER only if a future release needs to force another reset.
 */

const MARKER = 'bss-clean-slate-v1';

/** Every key the application writes is prefixed one of these two ways. */
const PREFIXES = ['bss-', 'bss_'];

export function ensureCleanSlate(): void {
  try {
    if (localStorage.getItem(MARKER) === 'done') return;

    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && PREFIXES.some((p) => key.startsWith(p))) doomed.push(key);
    }
    doomed.forEach((k) => localStorage.removeItem(k));

    localStorage.setItem(MARKER, 'done');
  } catch {
    // Private browsing or a disabled storage quota — nothing to clear.
  }
}

ensureCleanSlate();
