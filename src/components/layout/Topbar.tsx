import { useLocation } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { NotificationPanel } from '@/components/shared/NotificationPanel';
import { categoryForPath } from '@/constants';
import {
  Menu, Search, Plus, Sun, Moon, ChevronRight,
} from 'lucide-react';

export function Topbar() {
  const location = useLocation();
  const {
    toggleSidebar, setSearchOpen,
    theme, toggleTheme, setModalOpen,
  } = useAppStore();

  // Where am I — category, then page.
  const category = categoryForPath(location.pathname);
  const page = category.children.find((c) => c.path !== '/' && location.pathname.startsWith(c.path));

  const today = new Date().toLocaleDateString('en-IN', {
    month: 'short', day: 'numeric', year: 'numeric',
  });

  return (
    <header className="h-16 bg-card border-b-2 border-ink-soft flex items-center justify-between px-3 sm:px-4 gap-2 sm:gap-4 flex-shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={toggleSidebar}
          className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
        >
          <Menu className="w-[18px] h-[18px]" />
        </button>
        <nav className="flex items-center gap-1.5 min-w-0 text-[13.5px]">
          <span className={page ? 'text-muted-foreground font-medium' : 'font-bold text-foreground'}>
            {category.label}
          </span>
          {page && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              <span className="font-bold text-foreground truncate">{page.label}</span>
            </>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        {/* The one create action that starts everything else */}
        <button
          onClick={() => setModalOpen('lead')}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-[13px] font-bold bg-bss-red text-white hover:bg-red-700 transition-colors"
          title="New Lead"
        >
          <Plus className="w-4 h-4" />
          {/* On a phone the plus is the whole button — the words are the
              first thing that can go without losing the action. */}
          <span className="hidden sm:inline">New Lead</span>
        </button>

        {/* Bulk approach — a quieter secondary action */}
        <button
          onClick={() => setModalOpen('approach')}
          className="hidden sm:inline-flex items-center gap-1 px-3 py-2 rounded-xl border-2 border-ink-soft text-[13px] font-semibold hover:border-ink hover:bg-muted transition-colors"
        >
          Approach+
        </button>

        {/* Today, stated once — the reference point for every "so far". */}
        <span className="hidden lg:block text-[13px] font-semibold text-muted-foreground px-2 tabular-nums">
          {today}
        </span>

        {/* Search */}
        <button
          onClick={() => setSearchOpen(true)}
          className="w-9 h-9 rounded-full border-2 border-ink-soft flex items-center justify-center hover:border-ink transition-colors text-muted-foreground hover:text-foreground"
          title="Search (⌘K)"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Theme */}
        <button
          onClick={toggleTheme}
          className="w-9 h-9 rounded-full border-2 border-ink-soft flex items-center justify-center hover:border-ink transition-colors text-muted-foreground hover:text-foreground"
          title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        {/* Notifications */}
        <NotificationPanel />

      </div>
    </header>
  );
}
