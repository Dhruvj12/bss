import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, CompanySettings } from '@/types';
import { SEED_USER } from '@/services/seedData';

interface AppState {
  // Auth — auto-login with seed user
  user: User;
  isAuthenticated: boolean;
  setUser: (user: User | null) => void;

  // Company
  company: CompanySettings | null;
  setCompany: (company: CompanySettings | null) => void;

  // UI
  sidebarCollapsed: boolean;
  collapseSidebar: () => void;
  expandSidebar: () => void;
  toggleSidebar: () => void;

  // Theme
  theme: 'light' | 'dark';
  toggleTheme: () => void;

  // Global Search
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  // Active module
  activeModule: string;
  setActiveModule: (module: string) => void;

  // Modals
  modalOpen: string | null;
  setModalOpen: (modal: string | null) => void;
  editLeadId: string | null;
  setEditLeadId: (id: string | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      user: SEED_USER,
      isAuthenticated: true,
      setUser: (user) => set({ user: user || SEED_USER, isAuthenticated: true }),

      company: null,
      setCompany: (company) => set({ company }),

      sidebarCollapsed: false,
      collapseSidebar: () => set({ sidebarCollapsed: true }),
      expandSidebar: () => set({ sidebarCollapsed: false }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

      theme: 'light',
      toggleTheme: () =>
        set((s) => {
          const next = s.theme === 'light' ? 'dark' : 'light';
          document.documentElement.classList.toggle('dark', next === 'dark');
          return { theme: next };
        }),

      searchOpen: false,
      setSearchOpen: (open) => set({ searchOpen: open }),

      activeModule: 'dashboard',
      setActiveModule: (module) => set({ activeModule: module }),

      modalOpen: null,
      setModalOpen: (modal) => set({ modalOpen: modal }),
      editLeadId: null,
      setEditLeadId: (id) => set({ editLeadId: id }),
    }),
    {
      name: 'bss-app-store',
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    }
  )
);
