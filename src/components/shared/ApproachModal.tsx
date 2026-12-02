import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { uid, todayISO } from '@/utils';
import { COUNTRIES, STATES, CITIES } from '@/utils/locationData';
import { X, ArrowRight, Plus } from 'lucide-react';
import { CRM_STAGES, type Lead } from '@/types';
import { PhoneInputIN, EmailInput } from './PhoneEmailInputs';
import { Req } from '@/components/shared/Req';
import { MicButton } from '@/components/shared/NotesField';
import { ProductMultiSelect } from '@/components/shared/ProductMultiSelect';
import { Select } from '@/components/shared/Select';
import { Modal, modalField, modalLabel } from '@/components/shared/Modal';

const APPROACH_IDX = CRM_STAGES.indexOf('Approach');


/**
 * The qualification to give a follow-on deal.
 *
 * Taken from the deal the customer was picked from; if that one was never
 * qualified, the most recently qualified deal for the same organisation is
 * used instead. Blank only when the customer has never been qualified at
 * all — in which case the new deal must earn it like any other.
 */
function carriedQualification(from?: Lead | null) {
  const blank = { bant_budget: '', bant_authority: '', bant_need: '', bant_timeline: '' };
  if (!from) return blank;
  return {
    bant_budget: from.bant_budget || '',
    bant_authority: from.bant_authority || '',
    bant_need: from.bant_need || '',
    bant_timeline: from.bant_timeline || '',
  };
}

/**
 * Everything already known about an organisation, gathered from every deal
 * ever done with it.
 *
 * A follow-on deal should start with the customer already filled in. Taking
 * one lead is not enough — a later deal is often thinner than the first, so
 * a field left blank there would arrive blank here. Instead each field takes
 * the first non-empty value found, reading the deals oldest-first.
 *
 * Oldest-first matters most for provenance: where the enquiry came from and
 * which channel partner introduced them were established on the very first
 * deal, and they stay true for every deal after it.
 */
function profileForOrganisation(all: Lead[], organisation: string, fallback?: Lead | null): Lead | null {
  const history = all
    .filter((l) => l.organization?.trim().toLowerCase() === organisation.trim().toLowerCase())
    .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));

  if (!history.length) return fallback || null;

  const first = <K extends keyof Lead>(key: K): Lead[K] | undefined => {
    for (const l of history) {
      const v = l[key];
      if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)) return v;
    }
    return undefined;
  };

  // Start from the newest deal so the latest contact details win, then fill
  // every gap from the history behind it.
  const newest = history[history.length - 1];
  const merged: any = { ...newest };
  ([
    'contact_name', 'contact_phone', 'contact_email', 'department', 'address',
    'country', 'state', 'city', 'salesperson_id', 'source_id', 'industry_id',
    'region_id', 'priority_id', 'channel_partner_id', 'referred_by', 'notes',
    'product_ids', 'contacts',
    'bant_budget', 'bant_authority', 'bant_need', 'bant_timeline',
  ] as (keyof Lead)[]).forEach((k) => {
    const cur = (merged as any)[k];
    const blank = cur === undefined || cur === null || cur === '' || (Array.isArray(cur) && !cur.length);
    if (blank) {
      const found = first(k);
      if (found !== undefined) (merged as any)[k] = found;
    }
  });

  return merged as Lead;
}

export function ApproachModal() {
  const navigate = useNavigate();
  const { modalOpen, setModalOpen } = useAppStore();
  const store = useDataStore();
  const { leads, salespersons, products, sources, industries, regions, priorities, channels } = store;

  const [step, setStep] = useState<'select' | 'preview' | 'form'>('select');
  const [previewLead, setPreviewLead] = useState<any>(null);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [form, setForm] = useState({
    organization: '', contact_name: '', contact_phone: '', contact_email: '',
    department: '', address: '', referred_by: '', salesperson_id: salespersons[0]?.id || '',
    product_ids: [] as string[], source_id: '', industry_id: '', region_id: '',
    country: 'India', state: '', city: '', channel_partner_id: '',
    priority_id: '', notes: '',
    deal_name: '', customer_type: 'Existing' as 'New' | 'Existing',
  });
  const [contacts, setContacts] = useState<Array<{ name: string; designation: string; phone: string; email: string }>>([]);

  const set = (k: string, v: any) => setForm((p) => ({ ...p, [k]: v }));
  const inp = modalField;
  const lbl = modalLabel;

  const existingCustomers = useMemo(() => {
    const seen = new Set<string>();
    return leads.filter((l) => {
      if (CRM_STAGES.indexOf(l.stage) < APPROACH_IDX) return false;
      if (seen.has(l.organization)) return false;
      seen.add(l.organization);
      return true;
    });
  }, [leads]);

  function autofillFromLead(lead: any) {
    setForm({
      organization: lead.organization,
      contact_name: lead.contact_name,
      contact_phone: lead.contact_phone || '',
      contact_email: lead.contact_email || '',
      department: lead.department || '',
      address: lead.address || '',
      referred_by: lead.referred_by || '',
      salesperson_id: lead.salesperson_id,
      product_ids: [...(lead.product_ids || [])],
      source_id: lead.source_id || '',
      industry_id: lead.industry_id || '',
      region_id: lead.region_id || '',
      country: lead.country || 'India',
      state: lead.state || '',
      city: lead.city || '',
      channel_partner_id: lead.channel_partner_id || '',
      priority_id: lead.priority_id || '',
      notes: lead.notes || '',
      deal_name: '',
      customer_type: 'Existing',
    });
    // Copy additional contacts (except primary which is already in main form)
    setContacts((lead.contacts || []).filter((c: any) => !c.is_primary).map((c: any) => ({
      name: c.name || '', designation: c.designation || '', phone: c.phone || '', email: c.email || '',
    })));
  }

  useEffect(() => {
    if (modalOpen === 'approach') {
      const preselectOrg = (window as any).__approachPreselectOrg;
      if (preselectOrg) {
        const match = existingCustomers.find((l) => l.organization === preselectOrg);
        if (match) {
          const profile = profileForOrganisation(leads, match.organization, match);
          setPreviewLead(profile);
          autofillFromLead(profile);
          setStep('preview');
        }
        (window as any).__approachPreselectOrg = null;
      }
    }
  }, [modalOpen, existingCustomers]);

  if (modalOpen !== 'approach') return null;

  function handleSelect(id: string) {
    if (id === '__new__') {
      setForm((p) => ({ ...p, organization: '', contact_name: '', customer_type: 'Existing' }));
      setPreviewLead(null);
      setStep('form');
      return;
    }
    const lead = leads.find((l) => l.id === id);
    if (lead) {
      const profile = profileForOrganisation(leads, lead.organization, lead);
      setPreviewLead(profile);
      autofillFromLead(profile);
      setStep('preview');
    }
  }

  function handleSubmit() {
    if (!form.organization || !form.contact_name) return;
    const id = uid();
    const newLead: any = {
      id, organization: form.organization,
      contact_name: form.contact_name, contact_phone: form.contact_phone, contact_email: form.contact_email,
      department: form.department, address: form.address || [form.city, form.state, form.country].filter(Boolean).join(', '),
      country: form.country, state: form.state, city: form.city,
      salesperson_id: form.salesperson_id, product_ids: form.product_ids,
      source_id: form.source_id || undefined, industry_id: form.industry_id || undefined,
      region_id: form.region_id || undefined, priority_id: form.priority_id || undefined,
      channel_partner_id: form.channel_partner_id || undefined,
      referred_by: form.referred_by, notes: form.notes,
      contacts: contacts.filter((c) => c.name.trim()).map((c) => ({ id: uid(), name: c.name, designation: c.designation, phone: c.phone, email: c.email, is_primary: false })),
      deal_name: form.deal_name,
      // Approach+ exists for people you have already sold to.
      customer_type: 'Existing' as const,
      stage: 'Approach', resolution_code: '',
      // A second deal with a customer you already know starts qualified:
      // their budget, authority, need and timeline were established on the
      // first deal, and asking again would be theatre. Carried across so the
      // Approach stage is entered legitimately, not by skipping the gate.
      ...carriedQualification(previewLead),
      next_action_date: todayISO(),
      follow_up_date: todayISO(), last_contact_date: todayISO(),
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      quotations: [], meetings: [], activities: [], payments: [],
    };
    store.addLead(newLead);
    store.addActivity({ id: uid(), lead_id: id, entity_type: 'lead', entity_id: id, activity_type: 'lead_created', description: `Approach+ — Existing customer${form.deal_name ? ` · ${form.deal_name}` : ''}`, created_by: '', created_at: new Date().toISOString() });
    close();
    setTimeout(() => navigate(`/crm/${id}`), 50);
  }

  function close() {
    setModalOpen(null); setStep('select'); setSelectedLeadId(''); setPreviewLead(null);
    setContacts([]);
    setForm({
      organization: '', contact_name: '', contact_phone: '', contact_email: '',
      department: '', address: '', referred_by: '', salesperson_id: salespersons[0]?.id || '',
      product_ids: [], source_id: '', industry_id: '', region_id: '',
      country: 'India', state: '', city: '', channel_partner_id: '',
      priority_id: '', notes: '',
      deal_name: '', customer_type: 'Existing',
    });
  }

  return (
    <Modal
      title="Approach+"
      subtitle="Record a fresh interaction against a customer you already have."
      onClose={close}
    >
        <div>
          {step === 'select' && (
            <div>
              <p className="text-xs text-muted-foreground mb-3">Select an existing customer to record a new interaction, or add one manually.</p>
              <Select value={selectedLeadId} onChange={(e) => { setSelectedLeadId(e.target.value); if (e.target.value) handleSelect(e.target.value); }} className={inp}>
                <option value="">Choose existing customer...</option>
                {existingCustomers.map((l) => <option key={l.id} value={l.id}>{l.organization} — {l.contact_name}</option>)}
                <option value="__new__">+ Add Existing Customer (manual entry)</option>
              </Select>
            </div>
          )}

          {step === 'preview' && previewLead && (
            <div>
              <div className="card-quiet p-4 mb-3">
                <div className="eyebrow mb-2">Customer Details</div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div><span className="text-muted-foreground">Organization:</span> <strong>{previewLead.organization}</strong></div>
                  <div><span className="text-muted-foreground">Contact:</span> <strong>{previewLead.contact_name}</strong></div>
                  <div><span className="text-muted-foreground">Phone:</span> {previewLead.contact_phone || '—'}</div>
                  <div><span className="text-muted-foreground">Email:</span> {previewLead.contact_email || '—'}</div>
                  <div><span className="text-muted-foreground">City:</span> {previewLead.city || '—'}</div>
                  <div><span className="text-muted-foreground">State:</span> {previewLead.state || '—'}</div>
                  <div><span className="text-muted-foreground">Current Stage:</span> <strong>{previewLead.stage}</strong></div>
                  <div><span className="text-muted-foreground">Deals:</span> {leads.filter((l) => l.organization === previewLead.organization).length}</div>
                </div>
                {previewLead.product_ids && previewLead.product_ids.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-ink-soft">
                    <div className="text-[10px] font-semibold text-muted-foreground mb-1">Products / Services</div>
                    <div className="flex flex-wrap gap-1">
                      {previewLead.product_ids.map((pid: string) => {
                        const p = products.find((x) => x.id === pid);
                        return p ? <span key={pid} className="text-[10px] font-semibold bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded">{p.name}</span> : null;
                      })}
                    </div>
                  </div>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground mb-3">Confirm this is the correct customer, then continue to record a new interaction. All fields will be pre-filled from this customer's data.</p>
              <div className="flex justify-between">
                <button onClick={() => { setStep('select'); setPreviewLead(null); }}
                  className="btn-outline">← Back</button>
                <button onClick={() => setStep('form')}
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700">Continue <ArrowRight className="w-3 h-3" /></button>
              </div>
            </div>
          )}

          {step === 'form' && (
            <div>
              {previewLead && (
                <div className="card-quiet mb-3 px-3.5 py-2.5 text-[11.5px] text-muted-foreground">
                  ℹ️ All fields pre-filled from <strong>{previewLead.organization}</strong>. Edit as needed for this new interaction.
                </div>
              )}
              <div className="space-y-2.5">
                <div><label className={lbl}>Deal Name (To Differentiate This Interaction)</label><input value={form.deal_name} onChange={(e) => set('deal_name', e.target.value)} className={inp} placeholder="e.g. Microscope Order 2026" /></div>

                <div className="grid grid-cols-2 gap-3">
                  <div><label className={lbl}>Organization <Req /></label><input value={form.organization} onChange={(e) => set('organization', e.target.value)} className={inp} /></div>
                  <div><label className={lbl}>Contact Name <Req /></label><input value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} className={inp} /></div>
                  <div><label className={lbl}>Phone</label><PhoneInputIN value={form.contact_phone} onChange={(v) => set('contact_phone', v)} /></div>
                  <div><label className={lbl}>Email</label><EmailInput value={form.contact_email} onChange={(v) => set('contact_email', v)} /></div>
                  <div><label className={lbl}>Department</label><input value={form.department} onChange={(e) => set('department', e.target.value)} className={inp} /></div>
                  <div><label className={lbl}>Referred By</label><input value={form.referred_by} onChange={(e) => set('referred_by', e.target.value)} className={inp} /></div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div><label className={lbl}>Country</label><Select value={form.country} onChange={(e) => { set('country', e.target.value); set('state', ''); set('city', ''); }} className={inp}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</Select></div>
                  <div><label className={lbl}>State</label><Select value={form.state} onChange={(e) => { set('state', e.target.value); set('city', ''); }} className={inp}><option value="">Select</option>{(STATES[form.country] || []).map((s) => <option key={s}>{s}</option>)}</Select></div>
                  <div><label className={lbl}>City</label><Select value={form.city} onChange={(e) => set('city', e.target.value)} className={inp}><option value="">Select</option>{(CITIES[form.state] || []).map((c) => <option key={c}>{c}</option>)}</Select></div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div><label className={lbl}>Salesperson <Req /></label><Select value={form.salesperson_id} onChange={(e) => set('salesperson_id', e.target.value)} className={inp}>{salespersons.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}</Select></div>
                  <div><label className={lbl}>Lead Source</label><Select value={form.source_id} onChange={(e) => set('source_id', e.target.value)} className={inp}><option value="">Select...</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
                  <div><label className={lbl}>Industry</label><Select value={form.industry_id} onChange={(e) => set('industry_id', e.target.value)} className={inp}><option value="">Select...</option>{industries.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></div>
                  <div><label className={lbl}>Priority</label><Select value={form.priority_id} onChange={(e) => set('priority_id', e.target.value)} className={inp}><option value="">Select...</option>{priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></div>
                </div>

                {sources.find((s) => s.id === form.source_id)?.name === 'Channel Partner' && (
                  <div><label className={lbl}>Channel Partner</label>
                    <Select value={form.channel_partner_id} onChange={(e) => set('channel_partner_id', e.target.value)} className={inp}>
                      <option value="">Select partner...</option>
                      {channels.map((c) => <option key={c.id} value={c.id}>{c.organization}</option>)}
                    </Select>
                  </div>
                )}

                <div>
                  <label className={lbl}>Products / Services Interested In</label>
                  <ProductMultiSelect products={products} selected={form.product_ids} onChange={(ids) => set('product_ids', ids)} inp={inp} />
                  {form.product_ids.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {form.product_ids.map((id) => {
                        const p = products.find((x) => x.id === id);
                        return p ? (
                          <span key={id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bss-red/10 text-bss-red text-[10px] font-semibold">
                            {p.name}
                            <button type="button" onClick={() => set('product_ids', form.product_ids.filter((x) => x !== id))}><X className="w-2.5 h-2.5" /></button>
                          </span>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>


                {/* Additional contacts */}
                <div className="border border-border rounded-lg p-3">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold">Additional Contacts</span>
                    <button type="button" onClick={() => setContacts((prev) => [...prev, { name: '', designation: '', phone: '', email: '' }])} className="text-[10px] font-semibold text-bss-red hover:underline">+ Add Contact</button>
                  </div>
                  {contacts.map((c, i) => (
                    <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start mb-3 pb-3 border-b-2 border-ink-soft last:border-0">
                      <input value={c.name} onChange={(e) => { const u = [...contacts]; u[i] = { ...c, name: e.target.value }; setContacts(u); }} placeholder="Name" className={`min-w-0 sm:col-span-2 ${inp}`} />
                      <input value={c.designation} onChange={(e) => { const u = [...contacts]; u[i] = { ...c, designation: e.target.value }; setContacts(u); }} placeholder="Role" className={`min-w-0 ${inp}`} />
                      <div className="min-w-0"><PhoneInputIN value={c.phone} onChange={(v) => { const u = [...contacts]; u[i] = { ...c, phone: v }; setContacts(u); }} /></div>
                      <div className="min-w-0"><EmailInput value={c.email} onChange={(v) => { const u = [...contacts]; u[i] = { ...c, email: v }; setContacts(u); }} /></div>
                      <button type="button" onClick={() => setContacts((prev) => prev.filter((_, j) => j !== i))} className="text-foreground hover:text-bss-red mt-2"><X className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                  {contacts.length === 0 && <div className="text-[10px] text-muted-foreground">Primary contact above. Add more if needed.</div>}
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className={lbl}>Notes</label>
                    <MicButton value={form.notes} onChange={(v) => set('notes', v)} />
                  </div>
                  <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} className={`${inp} resize-y`} placeholder="Notes for this interaction — type or dictate" />
                </div>
              </div>

              <div className="flex justify-between mt-4">
                <button onClick={() => setStep(previewLead ? 'preview' : 'select')} className="btn-outline">← Back</button>
                <button onClick={handleSubmit} disabled={!form.organization || !form.contact_name} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-bold bg-bss-red text-white hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">Create & Open <ArrowRight className="w-3 h-3" /></button>
              </div>
            </div>
          )}
        </div>
    </Modal>
  );
}
