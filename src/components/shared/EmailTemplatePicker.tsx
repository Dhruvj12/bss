import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { sendTemplateEmail } from '@/utils/gmail';
import { Mail, X, Eye, Send } from 'lucide-react';
import type { Lead } from '@/types';

interface Props { lead: Lead; onClose: () => void; }

export function EmailTemplatePicker({ lead, onClose }: Props) {
  const { emailTemplates } = useDataStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const active = emailTemplates.filter((t) => t.is_active);
  const sel = selected ? active.find((t) => t.id === selected) : null;
  const prev = preview ? active.find((t) => t.id === preview) : null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(480px,95%)] max-h-[80vh] overflow-auto shadow-2xl">
        <div className="flex justify-between items-center px-4 py-3 border-b border-border">
          <h3 className="text-sm font-bold flex items-center gap-1.5"><Mail className="w-4 h-4 text-bss-red" /> Choose Email Template</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-2 gap-2 mb-3">
            {active.map((t) => (
              <button key={t.id} onClick={() => setSelected(t.id)}
                className={`text-left p-2.5 rounded-lg border transition ${selected === t.id ? 'border-bss-red bg-red-50/30 dark:bg-red-950/10' : 'border-border hover:border-gray-400'}`}>
                <div className="text-[11px] font-bold">{t.name}</div>
                <div className="text-[9px] text-muted-foreground capitalize">{t.category.replace(/_/g, ' ')}</div>
              </button>
            ))}
          </div>
          {sel && (
            <div className="bg-muted/10 rounded-lg border border-border p-3 mb-3">
              <div className="text-[10px] font-semibold mb-1">Preview: {sel.name}</div>
              <div className="text-[10px] text-muted-foreground"><strong>Subject:</strong> {sel.subject}</div>
              <div className="text-[10px] text-muted-foreground mt-1 line-clamp-4 whitespace-pre-wrap">{sel.body}</div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
            <button disabled={!selected} onClick={() => { if (sel) { sendTemplateEmail(lead, sel.category); onClose(); } }}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40"><Send className="w-3 h-3" /> Send Via Gmail</button>
          </div>
        </div>
      </div>
    </div>
  );
}
