import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from './useAppStore';

export function useKeyboardShortcuts() {
  const { setSearchOpen, toggleSidebar } = useAppStore();
  const navigate = useNavigate();

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      // Don't trigger when typing in inputs
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (target.isContentEditable) return;

      const isMod = e.metaKey || e.ctrlKey;

      // Cmd/Ctrl + K → Global Search
      if (isMod && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }

      // Cmd/Ctrl + B → Toggle Sidebar
      if (isMod && e.key === 'b') {
        e.preventDefault();
        toggleSidebar();
        return;
      }

      // Quick navigation (no modifier)
      if (!isMod && !e.altKey && !e.shiftKey) {
        switch (e.key) {
          case 'g':
            // Wait for second key
            break;
        }
      }

      // Alt + number → Quick nav
      if (e.altKey && !isMod) {
        const navMap: Record<string, string> = {
          '1': '/',
          '2': '/crm',
          '3': '/meetings',
          '4': '/quotations',
          '5': '/collection',
          '6': '/outstanding',
          '7': '/reports',
          '8': '/admin',
        };
        if (navMap[e.key]) {
          e.preventDefault();
          navigate(navMap[e.key]);
        }
      }
    }

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [navigate, setSearchOpen, toggleSidebar]);
}
