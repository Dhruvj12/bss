import { useEffect, useCallback, useRef } from 'react';

/**
 * Hook that warns the user before navigating away from a page with unsaved changes.
 * Uses the browser's beforeunload event.
 */
export function useUnsavedChangesWarning(hasChanges: boolean) {
  useEffect(() => {
    if (!hasChanges) return;

    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
      return e.returnValue;
    };

    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasChanges]);
}

/**
 * Hook that auto-saves form data to localStorage periodically.
 * Restores on mount if data exists.
 */
export function useAutoSave<T>(key: string, data: T, interval: number = 30000) {
  const timerRef = useRef<ReturnType<typeof setInterval>>();

  useEffect(() => {
    timerRef.current = setInterval(() => {
      localStorage.setItem(`bss-autosave-${key}`, JSON.stringify(data));
    }, interval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [key, data, interval]);

  const restore = useCallback((): T | null => {
    try {
      const saved = localStorage.getItem(`bss-autosave-${key}`);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }, [key]);

  const clear = useCallback(() => {
    localStorage.removeItem(`bss-autosave-${key}`);
  }, [key]);

  return { restore, clear };
}
