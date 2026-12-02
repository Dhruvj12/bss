import { useState } from 'react';
import { Bell, ToggleLeft, ToggleRight } from 'lucide-react';

const DEFAULT_RULES = [
  { id: '1', name: 'Follow-up Due', description: 'Alert when a follow-up date is reached', active: true },
  { id: '2', name: 'Meeting Tomorrow', description: 'Reminder the day before a scheduled meeting', active: true },
  { id: '3', name: 'Quote Pending > 7 days', description: 'Alert when a quotation has been pending for more than 7 days', active: true },
  { id: '4', name: 'PO Received', description: 'Notification when a purchase order is received', active: true },
  { id: '5', name: 'Outstanding > 60 days', description: 'Alert when outstanding exceeds 60 days', active: true },
  { id: '6', name: 'Payment Due', description: 'Reminder when a payment is due based on terms', active: true },
  { id: '7', name: 'Contract Renewal', description: 'Alert 30 days before channel partner agreement expires', active: false },
  { id: '8', name: 'Target Expiry', description: 'Alert when a target period is about to expire', active: true },
  { id: '9', name: 'New Lead Assigned', description: 'Notify salesperson when a new lead is assigned to them', active: true },
  { id: '10', name: 'Stage Changed', description: 'Notify manager when a lead changes stage', active: false },
];

export function NotificationRules() {
  const [rules, setRules] = useState(DEFAULT_RULES);

  function toggleRule(id: string) {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r)));
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <Bell className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">Notification Rules</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Configure which notifications are active. Notifications are generated automatically based on these rules and appear in the Notification Centre.
      </p>

      <div className="card-bold divide-y divide-border">
        {rules.map((rule) => (
          <div key={rule.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <div className="text-xs font-semibold">{rule.name}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">{rule.description}</div>
            </div>
            <button
              onClick={() => toggleRule(rule.id)}
              className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full transition ${rule.active ? 'bg-green-50 dark:bg-green-950/20 text-green-600' : 'bg-gray-100 dark:bg-gray-700 text-foreground'}`}
            >
              {rule.active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
              {rule.active ? 'Active' : 'Inactive'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
