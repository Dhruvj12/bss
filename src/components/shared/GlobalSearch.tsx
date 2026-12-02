import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { useHierarchy } from '@/services/hierarchy';
import { NAV_ITEMS } from '@/constants';
import { fmtCur, matchesSearch } from '@/utils';
import { Search, X, ArrowRight, Users, Calendar, FileText, Package, Building2, IndianRupee } from 'lucide-react';
import { cn } from '@/utils';

interface SearchResult {
  type: 'page' | 'lead' | 'meeting' | 'product' | 'channel' | 'quotation' | 'payment';
  label: string;
  description?: string;
  path: string;
  icon: React.ReactNode;
}

export function GlobalSearch() {
  const { searchOpen, setSearchOpen } = useAppStore();
  const { leads, meetings, products, channels, salespersons } = useDataStore();
  const hierarchy = useHierarchy();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();

  const results = useMemo((): SearchResult[] => {
    if (!searchOpen) return [];

    const items: SearchResult[] = [];

    // Pages (always show when no query)
    const pageResults = NAV_ITEMS
      .filter((item) => !query || matchesSearch(item.label + ' ' + item.key, query))
      .map((item): SearchResult => ({
        type: 'page', label: item.label, path: item.path,
        description: `Navigate to ${item.label}`,
        icon: <ArrowRight className="w-3 h-3" />,
      }));

    if (!query) return pageResults.slice(0, 12);

    // Leads
    leads.filter((l) => matchesSearch(l.organization + ' ' + l.contact_name + ' ' + (l.department || '') + ' ' + (l.contact_email || ''), query))
      .slice(0, 5).forEach((l) => {
        items.push({
          type: 'lead', label: l.organization,
          description: `${l.contact_name} · ${l.stage} · ${l.resolution_code || '—'}`,
          path: '/crm', icon: <Users className="w-3 h-3 text-blue-500" />,
        });
      });

    // Meetings
    meetings.filter((m) => matchesSearch(m.customer_name + ' ' + m.contact_person + ' ' + (m.purpose || ''), query))
      .slice(0, 3).forEach((m) => {
        items.push({
          type: 'meeting', label: m.customer_name,
          description: `${m.contact_person} · ${m.meeting_type} · ${m.date}`,
          path: '/meetings', icon: <Calendar className="w-3 h-3 text-amber-500" />,
        });
      });

    // Products — shown with their full Entity › Vertical path
    products.filter((p) => matchesSearch(p.name + ' ' + hierarchy.verticalNameOfProduct(p) + ' ' + hierarchy.entityNameOfProduct(p), query))
      .slice(0, 3).forEach((p) => {
        items.push({
          type: 'product', label: p.name,
          description: `${hierarchy.entityNameOfProduct(p)} › ${hierarchy.verticalNameOfProduct(p)} · ${fmtCur(p.price)}`,
          path: '/products', icon: <Package className="w-3 h-3 text-purple-500" />,
        });
      });

    // Channel Partners
    channels.filter((c) => matchesSearch(c.organization + ' ' + c.contact_person, query))
      .slice(0, 3).forEach((c) => {
        items.push({
          type: 'channel', label: c.organization,
          description: `${c.contact_person} · ${c.status}`,
          path: '/channel-partners', icon: <Building2 className="w-3 h-3 text-cyan-500" />,
        });
      });

    // Quotations (from leads)
    leads.forEach((l) => {
      (l.quotations || []).filter((q) => matchesSearch(l.organization + ' ' + (q.quotation_number || ''), query))
        .slice(0, 2).forEach((q) => {
          items.push({
            type: 'quotation', label: `${l.organization} — ${fmtCur(q.total)}`,
            description: `Rev ${q.revision} · ${q.status}`,
            path: '/quotations', icon: <FileText className="w-3 h-3 text-green-500" />,
          });
        });
    });

    // Pages at the end
    items.push(...pageResults.slice(0, 4));

    return items.slice(0, 15);
  }, [searchOpen, query, leads, meetings, products, channels, hierarchy]);

  useEffect(() => {
    if (searchOpen) { setQuery(''); setSelectedIndex(0); }
  }, [searchOpen]);

  useEffect(() => { setSelectedIndex(0); }, [query]);

  function handleSelect(result: SearchResult) {
    navigate(result.path);
    setSearchOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && results[selectedIndex]) { handleSelect(results[selectedIndex]); }
    else if (e.key === 'Escape') { setSearchOpen(false); }
  }

  if (!searchOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[12vh]">
      <div className="absolute inset-0 scrim animate-fade-in" onClick={() => setSearchOpen(false)} />
      <div className="relative w-full max-w-lg card-bold shadow-2xl animate-fade-in overflow-hidden">
        <div className="flex items-center gap-2 px-3 border-b border-border">
          <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={handleKeyDown}
            placeholder="Search leads, meetings, products, modules..."
            className="flex-1 py-3 text-sm bg-transparent outline-none placeholder:text-muted-foreground" />
          {query && <button onClick={() => setQuery('')} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>}
          <button onClick={() => setSearchOpen(false)} className="text-muted-foreground hover:text-foreground ml-1">
            <kbd className="px-1.5 py-0.5 rounded bg-muted text-[9px] font-mono">Esc</kbd>
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-1">
          {results.length === 0 && query && (
            <div className="px-3 py-8 text-center text-sm text-muted-foreground">No results for "{query}"</div>
          )}
          {results.map((result, idx) => (
            <button
              key={result.path + result.label + idx}
              onClick={() => handleSelect(result)}
              onMouseEnter={() => setSelectedIndex(idx)}
              className={cn(
                'flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm transition-colors text-left',
                idx === selectedIndex ? 'bg-muted' : 'hover:bg-muted/50'
              )}
            >
              <span className="flex-shrink-0 w-5 h-5 rounded bg-muted flex items-center justify-center">{result.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate">{result.label}</div>
                {result.description && <div className="text-[10px] text-muted-foreground truncate">{result.description}</div>}
              </div>
              <span className="text-[9px] text-muted-foreground capitalize px-1.5 py-0.5 rounded bg-muted/50">{result.type}</span>
            </button>
          ))}
        </div>

        <div className="px-3 py-2 border-t border-border flex items-center gap-3 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><kbd className="px-1 py-0.5 rounded bg-muted text-[9px] font-mono">↑↓</kbd> Navigate</span>
          <span className="inline-flex items-center gap-1"><kbd className="px-1 py-0.5 rounded bg-muted text-[9px] font-mono">↵</kbd> Open</span>
          <span className="inline-flex items-center gap-1"><kbd className="px-1 py-0.5 rounded bg-muted text-[9px] font-mono">⌘K</kbd> Toggle</span>
        </div>
      </div>
    </div>
  );
}
