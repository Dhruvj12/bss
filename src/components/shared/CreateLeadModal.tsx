import { useState, useEffect } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { uid, todayISO } from '@/utils';
import { X, AlertTriangle } from 'lucide-react';
import { PhoneInputIN, EmailInput } from './PhoneEmailInputs';
import { findDuplicates, type DuplicateMatch } from '@/utils/duplicateDetection';
import { COUNTRIES, STATES, CITIES } from '@/utils/locationData';
import type { Lead } from '@/types';
import { Req } from '@/components/shared/Req';
import { MicButton } from '@/components/shared/NotesField';
import { ProductMultiSelect } from '@/components/shared/ProductMultiSelect';
import { Select } from '@/components/shared/Select';
import { Modal, modalField, modalLabel } from '@/components/shared/Modal';


const BLANK_FORM = {
  organization: '', contact_name: '', contact_phone: '', contact_email: '',
  department: '', address: '', referred_by: '', salesperson_id: '',
  product_ids: [] as string[], source_id: '', industry_id: '', region_id: '',
  country: 'India', state: '', city: '', channel_partner_id: '',
  priority_id: '', notes: '', follow_up_date: '', customer_type: 'New' as 'New' | 'Existing',
};

export function CreateLeadModal() {
  const { modalOpen, setModalOpen, editLeadId, setEditLeadId } = useAppStore();
  const { salespersons, products, sources, industries, regions, priorities, addLead, leads, updateLead, channels } = useDataStore();
  const editLead = editLeadId ? leads.find((l) => l.id === editLeadId) : null;
  const isEdit = !!editLead;

  const [form, setForm] = useState({ ...BLANK_FORM });
  const [contacts, setContacts] = useState<Array<{ name: string; designation: string; phone: string; email: string }>>([]);
  const [phoneError, setPhoneError] = useState('');
  const [emailError, setEmailError] = useState('');

  // Opening the modal loads the lead being edited, so the form arrives filled
  // in and ready to change. Opening it for a new lead starts blank.
  useEffect(() => {
    if (modalOpen !== 'lead') return;
    if (editLead) {
      setForm({
        organization: editLead.organization || '',
        contact_name: editLead.contact_name || '',
        contact_phone: editLead.contact_phone || '',
        contact_email: editLead.contact_email || '',
        department: editLead.department || '',
        address: editLead.address || '',
        referred_by: editLead.referred_by || '',
        salesperson_id: editLead.salesperson_id || '',
        product_ids: editLead.product_ids || [],
        source_id: editLead.source_id || '',
        industry_id: editLead.industry_id || '',
        region_id: editLead.region_id || '',
        country: (editLead as any).country || 'India',
        state: (editLead as any).state || '',
        city: (editLead as any).city || '',
        channel_partner_id: (editLead as any).channel_partner_id || '',
        priority_id: editLead.priority_id || '',
        notes: editLead.notes || '',
        follow_up_date: editLead.follow_up_date || '',
        customer_type: ((editLead as any).customer_type || 'New') as 'New' | 'Existing',
      });
      setContacts((editLead.contacts || []).map((c) => ({
        name: c.name || '', designation: c.designation || '', phone: c.phone || '', email: c.email || '',
      })));
    } else {
      setForm({ ...BLANK_FORM });
      setContacts([]);
    }
    setPhoneError(''); setEmailError('');
  }, [modalOpen, editLeadId]);

  if (modalOpen !== 'lead') return null;

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  function close() {
    setModalOpen(null);
    setEditLeadId(null);
    setForm({ ...BLANK_FORM });
    setContacts([]);
  }

  function validatePhone(val: string) {
    const digits = val.replace(/\D/g, '');
    if (!digits) { setPhoneError(''); return; }
    if (digits.length !== 10) { setPhoneError('Must be 10 digits'); return; }
    if (!/^[6-9]/.test(digits)) { setPhoneError('Must start with 6-9'); return; }
    setPhoneError('');
  }

  function validateEmail(val: string) {
    if (!val) { setEmailError(''); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) { setEmailError('Invalid email'); return; }
    setEmailError('');
  }

  function handleSubmit() {
    if (!form.organization || !form.contact_name) return;
    if (phoneError || emailError) return;

    const editedContacts = contacts.filter((c) => c.name.trim())
      .map((c) => ({ id: uid(), name: c.name, designation: c.designation, phone: c.phone, email: c.email, is_primary: false }));

    // Editing updates the existing lead in place — never creates a second copy.
    if (isEdit && editLead) {
      updateLead(editLead.id, {
        organization: form.organization,
        address: [form.city, form.state, form.country].filter(Boolean).join(', '),
        country: form.country, state: form.state, city: form.city,
        channel_partner_id: form.channel_partner_id || undefined,
        department: form.department,
        customer_type: form.customer_type,
        contacts: editedContacts,
        contact_name: form.contact_name,
        contact_phone: form.contact_phone,
        contact_email: form.contact_email,
        referred_by: form.referred_by,
        salesperson_id: form.salesperson_id,
        product_ids: form.product_ids,
        source_id: form.source_id || undefined,
        industry_id: form.industry_id || undefined,
        region_id: form.region_id || undefined,
        priority_id: form.priority_id || undefined,
        notes: form.notes,
        follow_up_date: form.follow_up_date || undefined,
      });
      close();
      return;
    }

    const lead: Lead = {
      id: uid(),
      organization: form.organization,
      address: [form.city, form.state, form.country].filter(Boolean).join(', '),
      country: form.country, state: form.state, city: form.city,
      channel_partner_id: form.channel_partner_id || undefined,
      department: form.department,
      customer_type: form.customer_type,
      contacts: contacts.filter((c) => c.name.trim()).map((c, i) => ({ id: uid(), name: c.name, designation: c.designation, phone: c.phone, email: c.email, is_primary: false })),
      contact_name: form.contact_name,
      contact_phone: form.contact_phone,
      contact_email: form.contact_email,
      referred_by: form.referred_by,
      salesperson_id: form.salesperson_id,
      product_ids: form.product_ids,
      source_id: form.source_id || undefined,
      industry_id: form.industry_id || undefined,
      region_id: form.region_id || undefined,
      priority_id: form.priority_id || undefined,
      stage: 'Lead',
      resolution_code: '',
      bant_budget: '', bant_authority: '', bant_need: '', bant_timeline: '',
      notes: form.notes,
      follow_up_date: form.follow_up_date || undefined,
      next_action_date: form.follow_up_date || undefined,
      last_contact_date: todayISO(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      quotations: [], meetings: [], activities: [], payments: [],
    };

    addLead(lead);
    close();
  }

  // The outline, radius and focus ring come from the base layer, so a field
  // here is the same object as a field on any page behind it.
  const inp = modalField;
  const lbl = modalLabel;

  return (
    <Modal
      title={isEdit ? 'Edit Lead' : 'Create New Lead'}
      subtitle={isEdit ? editLead!.organization : 'Organisation and contact name are all that is required.'}
      onClose={close}
      footer={(
        <>
          <button onClick={close} className="btn-outline">Cancel</button>
          <button
            onClick={handleSubmit}
            disabled={!form.organization || !form.contact_name || !!phoneError || !!emailError}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-bss-red text-white hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isEdit ? 'Save Changes' : 'Create Lead'}
          </button>
        </>
      )}
    >
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
            {/* Organization */}
            <div>
              <label className={lbl}>Organization <Req /></label>
              <input value={form.organization} onChange={(e) => set('organization', e.target.value)} className={inp} placeholder="Company Name" />
              {/* Duplicate detection */}
              {form.organization.length > 2 && (() => {
                const dupes = findDuplicates(form.organization, form.contact_phone, form.contact_email);
                if (dupes.length === 0) return null;
                return (
                  <div className="mt-1 p-2 rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-400 mb-1"><AlertTriangle className="w-3 h-3" /> Possible duplicates found:</div>
                    {dupes.slice(0, 3).map((d) => (
                      <div key={d.lead.id} className="text-[10px] text-amber-600 dark:text-amber-400">{d.lead.organization} — {d.lead.contact_name} ({d.matchType}, {d.confidence})</div>
                    ))}
                  </div>
                );
              })()}
            </div>
            {/* Contact */}
            <div>
              <label className={lbl}>Contact Name <Req /></label>
              <input value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} className={inp} placeholder="Full Name" />
            </div>
            {/* Phone with +91 */}
            <div>
              <label className={lbl}>Phone</label>
              <PhoneInputIN
                value={form.contact_phone}
                onChange={(v) => set('contact_phone', v)}
                onValid={(v) => setPhoneError(v ? '' : 'invalid')}
              />
            </div>
            {/* Email */}
            <div>
              <label className={lbl}>Email</label>
              <EmailInput
                value={form.contact_email}
                onChange={(v) => set('contact_email', v)}
                onValid={(v) => setEmailError(v ? '' : 'invalid')}
              />
            </div>
            
            {/* Country */}
            <div>
              <label className={lbl}>Country</label>
              <Select value={form.country} onChange={(e) => { set('country', e.target.value); set('state', ''); set('city', ''); }} className={inp}>
                {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
            {/* State */}
            <div>
              <label className={lbl}>State</label>
              <Select value={form.state} onChange={(e) => { set('state', e.target.value); set('city', ''); }} className={inp}>
                <option value="">Select State</option>
                {(STATES[form.country] || []).map((s) => <option key={s}>{s}</option>)}
              </Select>
            </div>
            {/* City */}
            <div>
              <label className={lbl}>City</label>
              <Select value={form.city} onChange={(e) => set('city', e.target.value)} className={inp}>
                <option value="">Select City</option>
                {(CITIES[form.state] || []).map((c) => <option key={c}>{c}</option>)}
              </Select>
            </div>
            {/* Source */}
            <div>
              <label className={lbl}>Lead Source</label>
              <Select value={form.source_id} onChange={(e) => set('source_id', e.target.value)} className={inp}>
                <option value="">Select...</option>
                {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </div>
            {/* Channel Partner - shown when source is Channel Partner */}
            {sources.find((s) => s.id === form.source_id)?.name === 'Channel Partner' && (
            <div>
              <label className={lbl}>Select Channel Partner <Req /></label>
              <Select value={form.channel_partner_id} onChange={(e) => set('channel_partner_id', e.target.value)} className={inp}>
                <option value="">Select partner...</option>
                {channels.map((c) => <option key={c.id} value={c.id}>{c.organization}</option>)}
              </Select>
            </div>
            )}
            {/* Industry */}
            <div>
              <label className={lbl}>Industry</label>
              <Select value={form.industry_id} onChange={(e) => set('industry_id', e.target.value)} className={inp}>
                <option value="">Select...</option>
                {industries.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </div>
            
            {/* Products Interested In — multi-select */}
            <div className="col-span-2">
              <label className={lbl}>Products / Services Interested In</label>
              <ProductMultiSelect
                products={products}
                selected={form.product_ids}
                onChange={(ids) => setForm((p) => ({ ...p, product_ids: ids }))}
                inp={inp}
              />
              {form.product_ids.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {form.product_ids.map((id) => {
                    const p = products.find((x) => x.id === id);
                    return p ? (
                      <span key={id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bss-red/10 text-bss-red text-[10px] font-semibold">
                        {p.name}
                        <button type="button" onClick={() => setForm((prev) => ({ ...prev, product_ids: prev.product_ids.filter((x) => x !== id) }))}><X className="w-2.5 h-2.5" /></button>
                      </span>
                    ) : null;
                  })}
                </div>
              )}
            </div>
            {/* Who owns this lead. The list is whatever has been added under
                Admin → Dropdowns → Salespersons. */}
            <div>
              <label className={lbl}>Assign Salesperson</label>
              <Select
                value={form.salesperson_id}
                onChange={(e) => set('salesperson_id', e.target.value)}
                className={inp}
                disabled={salespersons.length === 0}
              >
                <option value="">Unassigned</option>
                {salespersons.map((sp) => (
                  <option key={sp.id} value={sp.id}>{sp.name}</option>
                ))}
              </Select>
              {salespersons.length === 0 && (
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  No salespersons yet — add them in Admin → Dropdowns.
                </p>
              )}
            </div>
            {/* Priority */}
            <div>
              <label className={lbl}>Priority</label>
              <Select value={form.priority_id} onChange={(e) => set('priority_id', e.target.value)} className={inp}>
                <option value="">Select...</option>
                {priorities.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </div>
            {/* Referred by */}
            <div>
              <label className={lbl}>Referred By</label>
              <input value={form.referred_by} onChange={(e) => set('referred_by', e.target.value)} className={inp} placeholder="Referrer Name" />
            </div>
            {/* Follow-up */}
            <div>
              <label className={lbl}>Next Follow-Up</label>
              <input type="date" value={form.follow_up_date} onChange={(e) => set('follow_up_date', e.target.value)} className={inp} />
            </div>
          </div>
          {/* Contact Details - multiple contacts */}
          <div className="border border-border rounded-lg p-3 mb-2">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-bold">Additional Contacts</span>
              <button type="button" onClick={() => setContacts((prev) => [...prev, { name: '', designation: '', phone: '', email: '' }])} className="text-[10px] font-semibold text-bss-red hover:underline">+ Add Contact</button>
            </div>
            {contacts.map((c, i) => (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start mb-3 pb-3 border-b-2 border-ink-soft last:border-0">
                <input value={c.name} onChange={(e) => { const upd = [...contacts]; upd[i] = { ...c, name: e.target.value }; setContacts(upd); }} placeholder="Full Name *" className={`min-w-0 sm:col-span-2 ${inp}`} />
                <input value={c.designation} onChange={(e) => { const upd = [...contacts]; upd[i] = { ...c, designation: e.target.value }; setContacts(upd); }} placeholder="Designation" className={`min-w-0 ${inp}`} />
                <div className="min-w-0"><PhoneInputIN value={c.phone} onChange={(v) => { const upd = [...contacts]; upd[i] = { ...c, phone: v }; setContacts(upd); }} /></div>
                <div className="min-w-0"><EmailInput value={c.email} onChange={(v) => { const upd = [...contacts]; upd[i] = { ...c, email: v }; setContacts(upd); }} /></div>
                <button type="button" onClick={() => setContacts((prev) => prev.filter((_, j) => j !== i))} className="text-foreground hover:text-bss-red justify-self-end sm:col-span-2 text-[12px] font-bold inline-flex items-center gap-1"><X className="w-3.5 h-3.5" /></button>
              </div>
            ))}
            {contacts.length === 0 && <div className="text-[10px] text-muted-foreground">Primary contact above. Add more contacts if needed.</div>}
          </div>

          {/* Notes */}
          <div>
            <div className="flex items-center justify-between">
              <label className={lbl}>Notes</label>
              <MicButton value={form.notes} onChange={(v) => set('notes', v)} />
            </div>
            <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Type Or Dictate" />
          </div>
        </div>
    </Modal>
  );
}
