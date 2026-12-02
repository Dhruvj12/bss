import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { fmtDate, matchesSearch, todayISO } from '@/utils';
import { PageHeader, Card, controlClass } from '@/components/shared/Page';
import { Shield, Search, Filter, Undo2 } from 'lucide-react';
import { Confirm } from '@/components/shared/Confirm';
import { Select } from '@/components/shared/Select';

export function AuditLogPage() {
  const { setActiveModule } = useAppStore();
  const { auditLogs, activities, leads, meetings, canUndoActivity, undoActivity } = useDataStore();
  useEffect(() => { setActiveModule('audit log'); }, [setActiveModule]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  /**
   * An audit trail is read to answer "what happened between these two
   * moments" — so the window has a date AND a time at each end. A blank
   * side is simply unbounded.
   */
  const [fromDate, setFromDate] = useState('');
  const [fromTime, setFromTime] = useState('');
  const [toDate, setToDate] = useState('');
  const [toTime, setToTime] = useState('');

  /** Local date-time strings sort correctly as text, so no parsing needed. */
  const fromStamp = fromDate ? fromDate + 'T' + (fromTime || '00:00') : '';
  const toStamp = toDate ? toDate + 'T' + (toTime || '23:59') : '';

  // Combine audit logs + activities into one unified timeline
  const combined = useMemo(() => {
    const items: Array<{
      id: string; date: string; type: string; action: string;
      entity: string; entityId: string; description: string;
      user: string; details?: string;
      /** Set only where the entry has an honest opposite. */
      undoable?: boolean; undoneAt?: string;
    }> = [];

    // From activities (CRM actions)
    activities.forEach((a) => {
      const lead = leads.find((l) => l.id === a.lead_id);
      items.push({
        id: a.id, date: a.created_at,
        type: a.entity_type, action: a.activity_type.replace(/_/g, ' '),
        entity: lead?.organization || a.entity_type,
        entityId: a.entity_id,
        description: a.description,
        user: a.created_by_name || a.created_by || 'System',
        undoable: canUndoActivity(a),
        undoneAt: a.undone_at,
      });
    });

    // From embedded lead activities
    leads.forEach((l) => {
      (l.activities || []).forEach((a) => {
        if (!items.find((x) => x.id === a.id)) {
          items.push({
            id: a.id, date: a.created_at,
            type: 'lead', action: a.activity_type.replace(/_/g, ' '),
            entity: l.organization,
            entityId: l.id,
            description: a.description,
            user: a.created_by_name || a.created_by || 'System',
            undoable: canUndoActivity(a),
            undoneAt: a.undone_at,
          });
        }
      });
    });

    // From audit logs
    auditLogs.forEach((log) => {
      items.push({
        id: log.id, date: log.created_at,
        type: log.entity_type, action: log.action,
        entity: log.entity_type,
        entityId: log.entity_id,
        description: `${log.action} on ${log.entity_type}`,
        user: log.user_name || 'System',
        details: log.changes ? JSON.stringify(log.changes, null, 2) : undefined,
      });
    });

    return items
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((item) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        // The stored stamp is a full ISO string; its local date-time prefix
        // compares directly against the bounds.
        const at = (item.date || '').slice(0, 16);
        if (fromStamp && at < fromStamp) return false;
        if (toStamp && at > toStamp) return false;
        if (search) return matchesSearch(item.entity + ' ' + item.description + ' ' + item.action, search);
        return true;
      });
  }, [activities, auditLogs, leads, search, typeFilter, fromStamp, toStamp, canUndoActivity]);

  /**
   * Undo asks first. Putting a stage back or removing a payment changes what
   * every report downstream will say, so it is never a single click.
   */
  const [pendingUndo, setPendingUndo] = useState<{ id: string; description: string } | null>(null);
  const [undoNote, setUndoNote] = useState('');

  const runUndo = () => {
    if (!pendingUndo) return;
    const r = undoActivity(pendingUndo.id);
    setPendingUndo(null);
    setUndoNote(r.ok ? 'Undone.' : (r.reason || 'That could not be undone.'));
    window.setTimeout(() => setUndoNote(''), 4000);
  };

  const entityTypes = [...new Set(combined.map((c) => c.type))];

  const actionColor = (action: string): string => {
    if (action.includes('created') || action.includes('create')) return '#16a34a';
    if (action.includes('stage') || action.includes('resolution')) return '#3b82f6';
    if (action.includes('payment') || action.includes('quote')) return '#8b5cf6';
    if (action.includes('meeting')) return '#d97706';
    if (action.includes('delete')) return '#DC2626';
    return '#6b6b6b';
  };

  const exportRows = combined.map((c) => ({
    when: new Date(c.date).toLocaleString('en-IN'),
    type: c.type,
    action: c.action,
    entity: c.entity,
    description: c.description,
    user: c.user,
  }));

  return (
    <div className="page-column">
      <PageHeader
        title="Audit Log"
        purpose="Every action, permanently recorded — who did what, and when."
        exportData={{
          columns: [
            { key: 'when', label: 'When' },
            { key: 'type', label: 'Type' },
            { key: 'action', label: 'Action' },
            { key: 'entity', label: 'Entity' },
            { key: 'description', label: 'Description' },
            { key: 'user', label: 'User' },
          ],
          rows: exportRows,
        }}
      />

      {/* Filters — search, type, and the window being examined */}
      <Card className="mb-5">
        <div className="flex gap-3 items-end flex-wrap">
          <div className="relative flex-1 min-w-[190px] max-w-xs">
            <label className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground mb-1.5">Search</label>
            <Search className="absolute left-3 top-[34px] w-3.5 h-3.5 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Audit Log"
              className={`${controlClass} w-full pl-9`} />
          </div>

          <div>
            <label className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground mb-1.5">Type</label>
            <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={controlClass}>
              <option value="all">All Types</option>
              {entityTypes.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </div>

          <div className="flex gap-2 items-end pl-3 border-l-2 border-ink-soft">
            <div>
              <label className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground mb-1.5">From</label>
              <input type="date" value={fromDate} max={toDate || undefined}
                onChange={(e) => setFromDate(e.target.value)} className={controlClass} />
            </div>
            <input type="time" value={fromTime} onChange={(e) => setFromTime(e.target.value)}
              disabled={!fromDate} title="From Time" className={controlClass} />
          </div>

          <div className="flex gap-2 items-end">
            <div>
              <label className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground mb-1.5">To</label>
              <input type="date" value={toDate} min={fromDate || undefined}
                onChange={(e) => setToDate(e.target.value)} className={controlClass} />
            </div>
            <input type="time" value={toTime} onChange={(e) => setToTime(e.target.value)}
              disabled={!toDate} title="To Time" className={controlClass} />
          </div>

          <button
            onClick={() => { setFromDate(todayISO()); setToDate(todayISO()); }}
            className="text-[12.5px] font-bold text-muted-foreground hover:text-foreground transition-colors pb-2"
          >
            Today
          </button>
          {(fromDate || toDate) && (
            <button
              onClick={() => { setFromDate(''); setFromTime(''); setToDate(''); setToTime(''); }}
              className="text-[12.5px] font-bold text-muted-foreground hover:text-foreground transition-colors pb-2"
            >
              Clear
            </button>
          )}

          <div className="text-[12.5px] text-muted-foreground ml-auto pb-2">{combined.length} entries</div>
        </div>
      </Card>

      {/* Timeline */}
      <div className="card-bold p-5">
        {combined.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">No Audit Entries Found</div>
        )}
        {combined.map((item, i) => (
          <div key={item.id} className="flex gap-3 mb-0.5">
            {/* Timeline line */}
            <div className="flex flex-col items-center w-3 pt-1.5">
              <div className="w-[7px] h-[7px] rounded-full flex-shrink-0" style={{ background: actionColor(item.action) }} />
              {i < combined.length - 1 && <div className="w-px flex-1 bg-border mt-0.5" />}
            </div>
            {/* Content */}
            <div className="flex-1 pb-3 border-b border-border/30 last:border-0">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-semibold capitalize" style={{ color: actionColor(item.action) }}>
                    {item.action}
                  </span>
                  <span className="text-xs text-muted-foreground ml-2">{item.entity}</span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {item.undoneAt && (
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Undone</span>
                  )}
                  {item.undoable && !item.undoneAt && (
                    <button
                      onClick={() => setPendingUndo({ id: item.id, description: item.description })}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border-2 border-ink-soft text-[10.5px] font-bold hover:border-bss-red hover:text-bss-red transition-colors"
                    >
                      <Undo2 className="w-3 h-3" /> Undo
                    </button>
                  )}
                  <span className="text-[10px] text-muted-foreground whitespace-nowrap">{fmtDate(item.date)}</span>
                </div>
              </div>
              <div className="text-[11px] text-foreground mt-0.5">{item.description}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">by {item.user}</div>
              {item.details && (
                <details className="mt-1">
                  <summary className="text-[10px] text-blue-500 cursor-pointer hover:underline">View Changes</summary>
                  <pre className="text-[9px] bg-muted/30 rounded p-2 mt-1 overflow-x-auto font-mono">{item.details}</pre>
                </details>
              )}
            </div>
          </div>
        ))}
      </div>

      {undoNote && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[95] card-bold px-4 py-2.5 text-[13px] font-semibold">
          {undoNote}
        </div>
      )}

      <Confirm
        open={!!pendingUndo}
        title="Are You Sure You Want To Undo This?"
        body={<>
          <span className="block font-semibold text-foreground">{pendingUndo?.description}</span>
          <span className="block mt-1.5">
            The change will be put back as it was, and the undo itself will be recorded here.
            Anything already reported from it will read differently afterwards.
          </span>
        </>}
        confirmLabel="Yes, Undo It"
        cancelLabel="Leave It"
        onConfirm={runUndo}
        onCancel={() => setPendingUndo(null)}
      />
    </div>
  );
}
