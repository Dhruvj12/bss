import { useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/utils';
import { useAppStore } from '@/hooks/useAppStore';
import { NAV_CATEGORIES, categoryForPath } from '@/constants';
import {
  LayoutDashboard, Clock, Users, Calendar, CalendarDays, CalendarCheck, TrendingUp, Handshake,
  Inbox, FileText, CreditCard, ShoppingCart, IndianRupee, AlertCircle, Flag, Workflow,
  Package, Grid3X3, Target, BarChart3, Settings, ChevronLeft, ChevronRight, Shield, UserPlus, CheckCircle2,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Clock, Users, Calendar, CalendarDays, CalendarCheck, TrendingUp, Handshake,
  Inbox, FileText, CreditCard, ShoppingCart, IndianRupee, AlertCircle, Flag, Workflow,
  Package, Grid3x3: Grid3X3, Target, BarChart3, Settings, Shield, UserPlus, CheckCircle2,
};

export function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { sidebarCollapsed, collapseSidebar, expandSidebar } = useAppStore();

  /**
   * Going somewhere closes the drawer — but only on the screens where it is
   * a drawer. On a laptop the rail is permanent and must not collapse just
   * because a link was followed.
   */
  const go = (path: string) => {
    navigate(path);
    if (window.matchMedia('(max-width: 1023px)').matches) collapseSidebar();
  };

  // Only the category you are inside opens its sub-modules. Six items at
  // rest, never twenty.
  const activeCategory = categoryForPath(location.pathname);


  return (
    <>
      {/*
        On a phone or tablet the sidebar is a drawer: it slides over the
        page and dims what is behind it, because 232px of a 390px screen is
        most of the screen. From `lg` up it is a rail that shares the width
        with the content, as before. One component, two behaviours — rather
        than a second navigation to keep in step.
      */}
      {!sidebarCollapsed && (
        <div
          onClick={collapseSidebar}
          className="fixed inset-0 z-40 scrim lg:hidden print:hidden"
          aria-hidden
        />
      )}
      <aside
        className={cn(
          'flex flex-col bg-sidebar text-sidebar-foreground border-r-2 border-ink-soft',
          'transition-all duration-200 h-screen print:hidden',
          // Off-canvas until opened, on small screens.
          'fixed inset-y-0 left-0 z-50 lg:static lg:z-auto lg:flex-shrink-0',
          sidebarCollapsed
            ? '-translate-x-full lg:translate-x-0 w-[232px] lg:w-[64px]'
            : 'translate-x-0 w-[232px]'
        )}
      >
      {/* Brand — a red tile and the product name, under its own rule. */}
      <div
        className={cn(
          'flex items-center gap-3 px-4 py-4 cursor-pointer select-none border-b-2 border-ink-soft',
          sidebarCollapsed && 'justify-center px-0',
        )}
        onClick={() => navigate('/')}
      >
        <div className="w-9 h-9 rounded-xl bg-bss-red flex items-center justify-center text-white font-black text-base flex-shrink-0">
          B
        </div>
        {!sidebarCollapsed && (
          <div className="min-w-0 leading-tight">
            <div className="font-extrabold text-[15px] truncate">BSS Sales</div>
            <div className="font-extrabold text-[15px] text-bss-red truncate -mt-0.5">Cultivator</div>
          </div>
        )}
      </div>

      {/* Navigation — categories, with sub-modules revealed on entry */}
      <nav className="flex-1 py-3 px-2.5 overflow-y-auto overflow-x-hidden">
        {NAV_CATEGORIES.map((cat) => {
          const Icon = ICON_MAP[cat.icon] || LayoutDashboard;
          const isOpen = activeCategory.key === cat.key;

          return (
            <div key={cat.key} className="mb-1">
              <button
                onClick={() => go(cat.path)}
                className={cn(
                  'flex items-center gap-3 w-full rounded-xl text-[13.5px] transition-colors',
                  sidebarCollapsed ? 'justify-center px-0 py-2.5' : 'px-3 py-2.5',
                  isOpen
                    ? 'bg-ink text-background font-bold'
                    : 'font-semibold hover:bg-muted'
                )}
                title={sidebarCollapsed ? cat.label : undefined}
              >
                <Icon
                  className={cn(
                    'w-[18px] h-[18px] flex-shrink-0',
                    isOpen ? '' : 'text-bss-red',
                  )}
                />
                {!sidebarCollapsed && <span className="truncate">{cat.label}</span>}
              </button>

              {/* Sub-modules — only for the category you are in */}
              {!sidebarCollapsed && isOpen && cat.children.length > 0 && (
                <div className="mt-1 mb-2 ml-[22px] pl-3.5 border-l-2 border-ink-soft space-y-0.5">
                  {cat.children.map((child) => {
                    const active = child.path === '/'
                      ? location.pathname === '/'
                      : location.pathname.startsWith(child.path);
                    return (
                      <button
                        key={child.key}
                        onClick={() => go(child.path)}
                        className={cn(
                          'block w-full text-left px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors truncate',
                          active
                            ? 'text-bss-red font-bold'
                            : 'text-muted-foreground font-medium hover:text-foreground hover:bg-muted'
                        )}
                      >
                        {child.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Collapse toggle */}
      <button
        onClick={() => (sidebarCollapsed ? expandSidebar() : collapseSidebar())}
        className="flex items-center justify-center py-3 border-t-2 border-ink-soft text-muted-foreground hover:text-foreground transition-colors"
      >
        {sidebarCollapsed ? (
          <ChevronRight className="w-4 h-4" />
        ) : (
          <ChevronLeft className="w-4 h-4" />
        )}
        </button>
      </aside>
    </>
  );
}
