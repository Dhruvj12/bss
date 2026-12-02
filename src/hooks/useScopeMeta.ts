import { useMemo } from 'react';
import { useDataStore } from '@/services/dataStore';
import { useHierarchyFilter } from '@/hooks/useHierarchyFilter';
import { fmtDate } from '@/utils';

/**
 * The filters in force, as plain key/value pairs.
 *
 * Every export that comes off a filtered screen carries this block above its
 * table. Without it a spreadsheet is a set of numbers with no statement of
 * what they cover — and a colleague opening it a week later has no way to
 * tell whether they are looking at one salesperson or the whole company.
 */
export function useScopeMeta(extra: Array<[string, string | number]> = []) {
  const store = useDataStore();
  const scope = useHierarchyFilter();

  return useMemo(() => {
    const entity = store.entities?.find((e) => e.id === scope.entityId)?.name;
    const vertical = store.verticals?.find((v) => v.id === scope.verticalId)?.name;
    const person = store.salespersons?.find((s) => s.id === scope.salespersonId)?.name;

    const meta: Array<[string, string | number]> = [
      ['Viewing', [entity, vertical, person].filter(Boolean).join('  >  ') || 'Company Wide'],
      ['Entity', entity || 'All Entities'],
      ['Vertical', vertical || 'All Verticals'],
      ['Salesperson', person || 'Anyone'],
      ['Period', scope.startDate && scope.endDate
        ? `${fmtDate(scope.startDate)} to ${fmtDate(scope.endDate)}`
        : 'All Time'],
      ...extra,
      ['Exported', new Date().toLocaleString('en-IN')],
    ];
    return meta;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope.entityId, scope.verticalId, scope.salespersonId, scope.startDate, scope.endDate,
      store.entities, store.verticals, store.salespersons, JSON.stringify(extra)]);
}
