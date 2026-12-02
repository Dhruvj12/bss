// ═══════════════════════════════════════════════════════════════
// BUSINESS HIERARCHY — Entity → Vertical → Product
// ───────────────────────────────────────────────────────────────
// The single backbone of the application. Every module resolves
// its data through these helpers so that no module can invent a
// different hierarchy, ask for Product before Vertical, or ask
// for Vertical before Entity.
//
//   Company View
//        ↓
//      Entity
//        ↓
//     Vertical
//        ↓
//   Salesperson
//        ↓
//      Period
// ═══════════════════════════════════════════════════════════════
import { useMemo } from 'react';
import { useDataStore } from './dataStore';
import type { Entity, Vertical, Product, Lead, Target } from '@/types';

// ─── Level lookups ───────────────────────────────────────────

/** Verticals belonging to one Entity. Pass no entity to get all (Company View). */
export function verticalsOfEntity(verticals: Vertical[], entityId?: string): Vertical[] {
  if (!entityId) return verticals;
  return verticals.filter((v) => v.entity_id === entityId);
}

/** Products belonging to one Vertical. */
export function productsOfVertical(products: Product[], verticalId?: string): Product[] {
  if (!verticalId) return products;
  return products.filter((p) => p.vertical_id === verticalId);
}

/** Every product under an Entity — resolved *through* its Verticals, never directly. */
export function productsOfEntity(products: Product[], verticals: Vertical[], entityId?: string): Product[] {
  if (!entityId) return products;
  const ids = new Set(verticalsOfEntity(verticals, entityId).map((v) => v.id));
  return products.filter((p) => ids.has(p.vertical_id));
}

/** A Product's Vertical. */
export function verticalOfProduct(verticals: Vertical[], product?: Product): Vertical | undefined {
  if (!product) return undefined;
  return verticals.find((v) => v.id === product.vertical_id);
}

/** A Product's Entity — always inherited through its Vertical. */
export function entityOfProduct(entities: Entity[], verticals: Vertical[], product?: Product): Entity | undefined {
  const v = verticalOfProduct(verticals, product);
  if (!v) return undefined;
  return entities.find((e) => e.id === v.entity_id);
}

/** A Vertical's Entity. */
export function entityOfVertical(entities: Entity[], vertical?: Vertical): Entity | undefined {
  if (!vertical) return undefined;
  return entities.find((e) => e.id === vertical.entity_id);
}

// ─── Lead placement in the hierarchy ─────────────────────────
// A lead sits in the hierarchy through the products attached to it.
// A lead touching products from several verticals belongs to all of them.

/** Vertical ids a lead touches, via its products. */
export function verticalIdsOfLead(lead: Lead, products: Product[]): string[] {
  const ids = new Set<string>();
  (lead.product_ids || []).forEach((pid) => {
    const p = products.find((x) => x.id === pid);
    if (p?.vertical_id) ids.add(p.vertical_id);
  });
  return Array.from(ids);
}

/** Entity ids a lead touches, resolved through Vertical. */
export function entityIdsOfLead(lead: Lead, products: Product[], verticals: Vertical[]): string[] {
  const ids = new Set<string>();
  verticalIdsOfLead(lead, products).forEach((vid) => {
    const v = verticals.find((x) => x.id === vid);
    if (v) ids.add(v.entity_id);
  });
  return Array.from(ids);
}

export function leadInVertical(lead: Lead, products: Product[], verticalId: string): boolean {
  return verticalIdsOfLead(lead, products).includes(verticalId);
}

export function leadInEntity(lead: Lead, products: Product[], verticals: Vertical[], entityId: string): boolean {
  return entityIdsOfLead(lead, products, verticals).includes(entityId);
}

// ─── The standard filter ─────────────────────────────────────

export interface HierarchyScope {
  entityId: string;      // '' = Company View
  verticalId: string;    // '' = all verticals in scope
  salespersonId: string; // '' = all salespersons
  startDate: string;     // '' = no lower bound
  endDate: string;       // '' = no upper bound
}

export const EMPTY_SCOPE: HierarchyScope = {
  entityId: '', verticalId: '', salespersonId: '', startDate: '', endDate: '',
};

/** Apply Entity → Vertical → Salesperson to a lead list, in that order.
 *  Period is deliberately NOT applied here: each module dates its own
 *  records (payment date, PO date, quote date), not the lead itself. */
export function applyScopeToLeads(
  leads: Lead[],
  scope: HierarchyScope,
  products: Product[],
  verticals: Vertical[],
): Lead[] {
  let out = leads;
  if (scope.entityId) out = out.filter((l) => leadInEntity(l, products, verticals, scope.entityId));
  if (scope.verticalId) out = out.filter((l) => leadInVertical(l, products, scope.verticalId));
  if (scope.salespersonId) out = out.filter((l) => l.salesperson_id === scope.salespersonId);
  return out;
}

/** Is a date inside the scope's period? An unset bound means "open". */
export function inPeriod(scope: HierarchyScope, date?: string): boolean {
  if (!date) return !scope.startDate && !scope.endDate;
  if (scope.startDate && date < scope.startDate) return false;
  if (scope.endDate && date > scope.endDate) return false;
  return true;
}

export function scopeIsActive(scope: HierarchyScope): boolean {
  return !!(scope.entityId || scope.verticalId || scope.salespersonId || scope.startDate || scope.endDate);
}

/** Human-readable breadcrumb of the current scope, e.g. "BSS › Survey Equipment". */
export function scopeLabel(scope: HierarchyScope, entities: Entity[], verticals: Vertical[]): string {
  const parts = ['Company View'];
  const e = entities.find((x) => x.id === scope.entityId);
  if (e) parts.push(e.name);
  const v = verticals.find((x) => x.id === scope.verticalId);
  if (v) parts.push(v.name);
  return parts.join(' › ');
}

// ─── Target roll-ups ─────────────────────────────────────────
// Targets are only ever entered at Vertical level. Entity totals and
// Company totals are always computed — never typed in by a user.

export const TARGET_METRICS = [
  'collection', 'sales', 'po_value', 'po_count', 'quote_value', 'quote_count',
  'meetings_new', 'meetings_existing', 'promised_value', 'promised_qty',
] as const;

export type TargetTotals = Record<string, number>;

export function sumTargets(targets: Target[]): TargetTotals {
  const out: TargetTotals = {};
  targets.forEach((t) => {
    const row = t as any;
    Object.keys(row).forEach((k) => {
      if (typeof row[k] === 'number') out[k] = (out[k] || 0) + row[k];
    });
  });
  return out;
}

/** Totals for one Vertical (the only level a user actually types into). */
export function verticalTotals(targets: Target[], verticalId: string): TargetTotals {
  return sumTargets(targets.filter((t) => t.vertical_id === verticalId));
}

/** Entity totals = sum of every Vertical beneath the Entity. Automatic. */
export function entityTotals(targets: Target[], entityId: string): TargetTotals {
  return sumTargets(targets.filter((t) => t.entity_id === entityId));
}

/** Company totals = sum of every Entity. Automatic. */
export function companyTotals(targets: Target[]): TargetTotals {
  return sumTargets(targets);
}

// ─── React hook ──────────────────────────────────────────────

/** Convenience hook giving every module the same hierarchy view of the store. */
export function useHierarchy() {
  const entities = useDataStore((s) => s.entities);
  const verticals = useDataStore((s) => s.verticals);
  const products = useDataStore((s) => s.products);

  return useMemo(() => {
    const safeEntities = entities || [];
    const safeVerticals = verticals || [];
    const safeProducts = products || [];
    return {
      entities: safeEntities,
      verticals: safeVerticals,
      products: safeProducts,
      verticalsFor: (entityId?: string) => verticalsOfEntity(safeVerticals, entityId),
      productsFor: (verticalId?: string) => productsOfVertical(safeProducts, verticalId),
      entityName: (id?: string) => safeEntities.find((e) => e.id === id)?.name || '—',
      verticalName: (id?: string) => safeVerticals.find((v) => v.id === id)?.name || '—',
      productName: (id?: string) => safeProducts.find((p) => p.id === id)?.name || '—',
      /** Entity name for a product — inherited through its Vertical. */
      entityNameOfProduct: (product?: Product) => entityOfProduct(safeEntities, safeVerticals, product)?.name || '—',
      verticalNameOfProduct: (product?: Product) => verticalOfProduct(safeVerticals, product)?.name || '—',
    };
  }, [entities, verticals, products]);
}
