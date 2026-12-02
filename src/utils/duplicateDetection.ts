import { useDataStore } from '@/services/dataStore';
import type { Lead } from '@/types';

export interface DuplicateMatch {
  lead: Lead;
  matchType: 'organization' | 'phone' | 'email';
  confidence: 'high' | 'medium';
}

/**
 * Check for duplicate leads based on org name, phone, or email
 */
export function findDuplicates(org: string, phone?: string, email?: string): DuplicateMatch[] {
  const { leads } = useDataStore.getState();
  const matches: DuplicateMatch[] = [];
  const orgLower = org.toLowerCase().trim();

  leads.forEach((l) => {
    // Exact org match
    if (l.organization.toLowerCase().trim() === orgLower) {
      matches.push({ lead: l, matchType: 'organization', confidence: 'high' });
      return;
    }
    // Partial org match (>70% similar)
    if (orgLower.length > 3 && l.organization.toLowerCase().includes(orgLower.slice(0, Math.floor(orgLower.length * 0.7)))) {
      matches.push({ lead: l, matchType: 'organization', confidence: 'medium' });
      return;
    }
    // Phone match
    if (phone && phone.length >= 10 && l.contact_phone && l.contact_phone.includes(phone.slice(-10))) {
      matches.push({ lead: l, matchType: 'phone', confidence: 'high' });
      return;
    }
    // Email match
    if (email && email.length > 3 && l.contact_email && l.contact_email.toLowerCase() === email.toLowerCase()) {
      matches.push({ lead: l, matchType: 'email', confidence: 'high' });
      return;
    }
  });

  return matches;
}
