import { useState } from 'react';
import { Settings } from 'lucide-react';

const LEAD_FIELDS = [
  { key: 'organization', label: 'Organization', locked: true },
  { key: 'contact_name', label: 'Contact Name', locked: true },
  { key: 'contact_phone', label: 'Phone' },
  { key: 'contact_email', label: 'Email' },
  { key: 'department', label: 'Department' },
  { key: 'address', label: 'Address' },
  { key: 'customer_type', label: 'Customer Type (New/Existing)' },
  { key: 'referred_by', label: 'Referred By' },
  { key: 'source_id', label: 'Lead Source' },
  { key: 'industry_id', label: 'Industry' },
  { key: 'region_id', label: 'Region' },
  { key: 'priority_id', label: 'Priority' },
  { key: 'product_ids', label: 'Products' },
  { key: 'follow_up_date', label: 'Follow-up Date' },
  { key: 'bant_budget', label: 'BANT — Budget' },
  { key: 'bant_authority', label: 'BANT — Authority' },
  { key: 'bant_need', label: 'BANT — Need' },
  { key: 'bant_timeline', label: 'BANT — Timeline' },
  { key: 'notes', label: 'Notes' },
];

const MEETING_FIELDS = [
  { key: 'customer_name', label: 'Customer', locked: true },
  { key: 'contact_person', label: 'Contact Person', locked: true },
  { key: 'date', label: 'Date', locked: true },
  { key: 'time', label: 'Time' },
  { key: 'meeting_type', label: 'Meeting Type' },
  { key: 'location', label: 'Location' },
  { key: 'purpose', label: 'Purpose' },
  { key: 'products_discussed', label: 'Products Discussed' },
  { key: 'competitor', label: 'Competitor' },
  { key: 'decision_maker', label: 'Decision Maker' },
  { key: 'notes', label: 'Notes' },
];

interface FieldConfig { required: boolean; visible: boolean; }

export function FormConfig({ type }: { type: 'lead' | 'meeting' }) {
  const fields = type === 'lead' ? LEAD_FIELDS : MEETING_FIELDS;
  const storageKey = `bss-form-config-${type}`;

  const [config, setConfig] = useState<Record<string, FieldConfig>>(() => {
    try { 
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      // Default: all fields required + visible unless saved otherwise
      const defaults: Record<string, FieldConfig> = {};
      fields.forEach((f) => { defaults[f.key] = { required: true, visible: true }; });
      return { ...defaults, ...saved };
    } catch { 
      const defaults: Record<string, FieldConfig> = {};
      fields.forEach((f) => { defaults[f.key] = { required: true, visible: true }; });
      return defaults;
    }
  });

  function toggle(key: string, prop: 'required' | 'visible') {
    setConfig((prev) => {
      const field = prev[key] || { required: false, visible: true };
      const updated = { ...prev, [key]: { ...field, [prop]: !field[prop] } };
      localStorage.setItem(storageKey, JSON.stringify(updated));
      return updated;
    });
  }

  const getField = (key: string): FieldConfig => config[key] || { required: false, visible: true };

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <Settings className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">{type === 'lead' ? 'Lead' : 'Meeting'} Form Configuration</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-3">Control which fields are required and visible in the {type} form.</p>

      <div className="card-bold overflow-hidden">
        <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted/30">
              <th className="text-left px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border">Field</th>
              <th className="text-center px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border w-24">Required</th>
              <th className="text-center px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border w-24">Visible</th>
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => {
              const fc = getField(f.key);
              const locked = (f as any).locked;
              return (
                <tr key={f.key} className="border-b border-border/30 hover:bg-muted/10">
                  <td className="px-3 py-2 font-semibold">{f.label}{locked && <span className="text-[8px] text-muted-foreground ml-1">(always on)</span>}</td>
                  <td className="text-center px-3 py-2">
                    <button onClick={() => !locked && toggle(f.key, 'required')} disabled={locked}
                      className={`w-8 h-4 rounded-full transition ${locked ? 'bg-green-400 cursor-not-allowed' : fc.required ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}>
                      <div className={`w-3 h-3 bg-white rounded-full transition-transform ${(locked || fc.required) ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    </button>
                  </td>
                  <td className="text-center px-3 py-2">
                    <button onClick={() => !locked && toggle(f.key, 'visible')} disabled={locked}
                      className={`w-8 h-4 rounded-full transition ${locked ? 'bg-green-400 cursor-not-allowed' : fc.visible ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}>
                      <div className={`w-3 h-3 bg-white rounded-full transition-transform ${(locked || fc.visible) ? 'translate-x-4' : 'translate-x-0.5'}`} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
