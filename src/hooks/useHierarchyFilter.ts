import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { HierarchyScope } from '@/services/hierarchy';
import { EMPTY_SCOPE } from '@/services/hierarchy';

/**
 * The ONE filter state, shared by every module.
 *
 *   Company View → Entity → Vertical → Salesperson → Period
 *
 * Keeping it in a single store means the user's context follows them:
 * pick "BSS › Survey Equipment" on the Dashboard, move to Promised vs
 * Actual or Quotations, and the same scope is still applied. The
 * navigation and the data hierarchy never change shape.
 */
interface HierarchyFilterState extends HierarchyScope {
  setEntity: (entityId: string) => void;
  setVertical: (verticalId: string) => void;
  setSalesperson: (salespersonId: string) => void;
  setPeriod: (startDate: string, endDate: string) => void;
  reset: () => void;
  scope: () => HierarchyScope;
}

export const useHierarchyFilter = create<HierarchyFilterState>()(
  persist(
    (set, get) => ({
      ...EMPTY_SCOPE,

      // Changing a level always clears the levels beneath it, so the
      // filter can never end up in a state like "all entities, but the
      // Survey Equipment vertical of BSS".
      setEntity: (entityId) => set({ entityId, verticalId: '' }),
      setVertical: (verticalId) => set({ verticalId }),
      setSalesperson: (salespersonId) => set({ salespersonId }),
      setPeriod: (startDate, endDate) => set({ startDate, endDate }),
      reset: () => set({ ...EMPTY_SCOPE }),

      scope: () => {
        const s = get();
        return {
          entityId: s.entityId,
          verticalId: s.verticalId,
          salespersonId: s.salespersonId,
          startDate: s.startDate,
          endDate: s.endDate,
        };
      },
    }),
    {
      name: 'bss-hierarchy-filter',
      partialize: (s) => ({
        entityId: s.entityId,
        verticalId: s.verticalId,
        salespersonId: s.salespersonId,
        startDate: s.startDate,
        endDate: s.endDate,
      }),
    },
  ),
);
