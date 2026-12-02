import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { uid } from '@/utils';
import { Plus, X, CreditCard, Check } from 'lucide-react';
import type { PaymentTerm, PaymentMilestone } from '@/types';
import { Req } from '@/components/shared/Req';

export function PaymentTermsMaster() {
  const { paymentTerms, addPaymentTerm, updatePaymentTerm, removePaymentTerm } = useDataStore();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', milestones: [{ id: uid(), description: '', percentage: 100, due_days: 0, sequence: 1 }] as PaymentMilestone[] });

  function addMilestone() {
    setForm((p) => ({ ...p, milestones: [...p.milestones, { id: uid(), description: '', percentage: 0, due_days: 0, sequence: p.milestones.length + 1 }] }));
  }

  function updateMilestone(id: string, field: string, value: string | number) {
    setForm((p) => ({ ...p, milestones: p.milestones.map((m) => (m.id === id ? { ...m, [field]: value } : m)) }));
  }

  function removeMilestone(id: string) {
    setForm((p) => ({ ...p, milestones: p.milestones.filter((m) => m.id !== id) }));
  }

  function handleSave() {
    if (!form.name || form.milestones.length === 0) return;
    addPaymentTerm({ id: uid(), name: form.name, milestones: form.milestones, is_default: false, is_active: true, created_at: new Date().toISOString() });
    setShowForm(false);
    setForm({ name: '', milestones: [{ id: uid(), description: '', percentage: 100, due_days: 0, sequence: 1 }] });
  }

  const totalPct = (ms: PaymentMilestone[]) => ms.reduce((s, m) => s + m.percentage, 0);
  const inp = "w-full px-2.5 py-2 rounded-md border border-border text-xs bg-card focus:outline-none focus:ring-2 focus:ring-bss-red/20";

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-bss-red" />
          <h3 className="text-sm font-bold">Payment Terms</h3>
        </div>
        <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-[11px] font-semibold bg-bss-red text-white hover:bg-red-700 transition"><Plus className="w-3.5 h-3.5" /> Add Terms</button>
      </div>
      <p className="text-xs text-muted-foreground mb-4">Define payment milestones with percentage, description, and due days. Quotations, POs, SOs, and Collections reference these terms.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {paymentTerms.map((pt) => (
          <div key={pt.id} className={`bg-card rounded-xl border p-4 ${pt.is_default ? 'border-green-300' : 'border-border'}`}>
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs font-bold">{pt.name}</h4>
                {pt.is_default && <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-green-50 text-green-600">DEFAULT</span>}
              </div>
              <div className="flex gap-1">
                <button onClick={() => updatePaymentTerm(pt.id, { is_default: true })} className="text-gray-300 hover:text-green-600 transition" title="Set Default"><Check className="w-3 h-3" /></button>
                <button onClick={() => removePaymentTerm(pt.id)} className="text-gray-300 hover:text-bss-red transition"><X className="w-3 h-3" /></button>
              </div>
            </div>
            {pt.milestones.sort((a, b) => a.sequence - b.sequence).map((m, i) => (
              <div key={m.id} className="flex items-center gap-2 mb-1.5 text-[11px]">
                <span className="w-5 h-5 rounded-full bg-muted text-[9px] font-bold flex items-center justify-center">{i + 1}</span>
                <span className="flex-1">{m.description || `Milestone ${i + 1}`}</span>
                <span className="font-bold text-bss-red">{m.percentage}%</span>
                <span className="text-muted-foreground">{m.due_days}d</span>
              </div>
            ))}
            <div className="flex justify-between text-[10px] mt-2 pt-2 border-t border-border">
              <span className="text-muted-foreground">{pt.milestones.length} milestones</span>
              <span className={`font-bold ${totalPct(pt.milestones) === 100 ? 'text-green-600' : 'text-bss-red'}`}>{totalPct(pt.milestones)}% total</span>
            </div>
          </div>
        ))}
      </div>

      {/* Add Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim" onClick={() => setShowForm(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(520px,95%)] max-h-[85vh] overflow-auto shadow-2xl p-5">
            <h3 className="text-sm font-bold mb-3">Create Payment Terms</h3>
            <div className="space-y-3">
              <div><label className="block text-[11px] font-semibold text-foreground mb-1">Terms Name <Req /></label>
                <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className={inp} placeholder="e.g. 30-40-30" /></div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-[11px] font-semibold text-foreground">Milestones</label>
                  <button onClick={addMilestone} className="text-[10px] text-bss-red font-semibold hover:underline">+ Add Milestone</button>
                </div>
                {form.milestones.map((m, i) => (
                  <div key={m.id} className="flex gap-2 items-center mb-2">
                    <span className="text-[10px] font-bold text-muted-foreground w-4">{i + 1}</span>
                    <input value={m.description} onChange={(e) => updateMilestone(m.id, 'description', e.target.value)} className={`flex-1 ${inp}`} placeholder="Description" />
                    <div className="w-16"><input type="number" value={m.percentage} onChange={(e) => updateMilestone(m.id, 'percentage', Number(e.target.value))} className={inp} placeholder="%" /></div>
                    <div className="w-16"><input type="number" value={m.due_days} onChange={(e) => updateMilestone(m.id, 'due_days', Number(e.target.value))} className={inp} placeholder="Days" /></div>
                    {form.milestones.length > 1 && <button onClick={() => removeMilestone(m.id)} className="text-gray-300 hover:text-bss-red"><X className="w-3.5 h-3.5" /></button>}
                  </div>
                ))}
                <div className={`text-[10px] font-bold text-right ${totalPct(form.milestones) === 100 ? 'text-green-600' : 'text-bss-red'}`}>Total: {totalPct(form.milestones)}%</div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setShowForm(false)} className="px-3 py-1.5 rounded-md text-xs font-semibold border border-border hover:bg-muted">Cancel</button>
              <button onClick={handleSave} disabled={!form.name || totalPct(form.milestones) !== 100} className="px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40">Create Terms</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
