import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { useDataStore } from '@/services/dataStore';
import { fmtCur, fmtDate, uid, todayISO, matchesSearch } from '@/utils';
import { Plus, Search, X, Upload } from 'lucide-react';
import { Req } from '@/components/shared/Req';
import { PageHeader, Card, Stat, Table, Th, Td, Tr, EmptyState, controlClass } from '@/components/shared/Page';
import { NotesField, MicButton } from '@/components/shared/NotesField';
import { BulkUploadPanel } from '@/components/shared/BulkUploadPanel';
import { downloadChannelPartnerSheet, parseChannelPartnerSheet } from '@/services/bulkUpload';
import type { ChannelPartner, Lead } from '@/types';
import { PhoneInputIN, EmailInput } from '@/components/shared/PhoneEmailInputs';

/**
 * CHANNEL PARTNERS
 *
 * One question: who brings us business, and what is it worth?
 *
 * The screen used to show four headline cards, a partner list, three more
 * cards and an enquiry list all at once. Now the list answers the question
 * on its own — name, enquiries, pipeline and won, in one row each — and a
 * partner's detail is a screen of its own rather than a panel competing
 * with the list. Nothing was taken away: adding partners, logging meetings,
 * notes and the enquiry breakdown are all still here.
 */
export function ChannelPartnerWorkspace() {
  const navigate = useNavigate();
  const { setActiveModule } = useAppStore();
  const store = useDataStore();
  const { channels, leads } = store;
  useEffect(() => { setActiveModule('channel partners'); }, [setActiveModule]);

  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [showMtg, setShowMtg] = useState<string | null>(null);
  const [form, setForm] = useState({ organization: '', contact_person: '', phone: '', email: '', notes: '' });
  const [mtgForm, setMtgForm] = useState({ date: todayISO(), time: '', notes: '' });

  /** What the bulk sheet's dropdowns are built from, and validated against. */
  const masters = () => ({
    salespersons: store.salespersons,
    sources: store.sources,
    industries: store.industries,
    regions: store.regions,
    priorities: store.priorities,
    products: store.products,
    channels: store.channels,
    leads: store.leads,
  });

  const inp = 'w-full px-2.5 py-2 rounded-md border border-ink-soft bg-card text-[12px] focus:outline-none focus:ring-1 focus:ring-bss-red/30 transition';
  const lbl = 'block text-[10.5px] text-muted-foreground uppercase tracking-wider font-medium mb-1';

  // Won is Order or Collection; lost is carried on the resolution, not the
  // stage — the same rule the Dashboard and Performance use.
  const isWon = (l: Lead) => l.stage === 'Order' || l.stage === 'Collection';
  const isLost = (l: Lead) => (l.resolution_code || '').toLowerCase().includes('lost');

  const leadsOf = (cpId: string) => leads.filter((l) => l.channel_partner_id === cpId);
  const statsOf = (cpId: string) => {
    const linked = leadsOf(cpId);
    return {
      enquiries: linked.length,
      pipeline: linked.filter((l) => !isWon(l) && !isLost(l)).reduce((s, l) => s + (l.purchase_order?.value || 0), 0),
      won: linked.filter(isWon).reduce((s, l) => s + (l.purchase_order?.value || 0), 0),
    };
  };

  const filtered = useMemo(
    () => channels.filter((c) => !search || matchesSearch(`${c.organization} ${c.contact_person}`, search)),
    [channels, search],
  );

  const totals = useMemo(() => {
    const linked = leads.filter((l) => l.channel_partner_id);
    return {
      enquiries: linked.length,
      pipeline: linked.filter((l) => !isWon(l) && !isLost(l)).reduce((s, l) => s + (l.purchase_order?.value || 0), 0),
      won: linked.filter(isWon).reduce((s, l) => s + (l.purchase_order?.value || 0), 0),
    };
  }, [leads]);

  function addPartner() {
    if (!form.organization.trim()) return;
    const stamp = new Date().toISOString();
    store.addChannel({
      id: uid(),
      organization: form.organization.trim(),
      contact_person: form.contact_person.trim(),
      phone: form.phone, email: form.email, notes: form.notes,
      product_ids: [], status: 'Active', salesperson_id: '',
      target_enquiries: 0, target_sales: 0, deposit: 0,
      created_at: stamp, updated_at: stamp,
    });
    setShowAdd(false);
    setForm({ organization: '', contact_person: '', phone: '', email: '', notes: '' });
  }

  function logMeeting(cpId: string) {
    const cp = channels.find((c) => c.id === cpId);
    if (!cp) return;
    store.addMeeting({
      id: uid(), lead_id: '', customer_name: cp.organization, contact_person: cp.contact_person,
      salesperson_id: '', date: mtgForm.date, time: mtgForm.time, meeting_type: 'Channel Partner',
      purpose: mtgForm.notes, status: 'Completed', outcome: mtgForm.notes,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    });
    setShowMtg(null);
    setMtgForm({ date: todayISO(), time: '', notes: '' });
  }

  const open = openId ? channels.find((c) => c.id === openId) : null;

  /** The partner league table, and every lead each one introduced. */
  const exportPages = useMemo(() => [{
    name: 'Channel Partners',
    sections: [
      { title: 'Summary', meta: [
        ['Partners', channels.length],
        ['Enquiries', totals.enquiries],
        ['Pipeline Value', totals.pipeline],
        ['Won Value', totals.won],
        ['Search', search || 'None'],
        ['Exported', new Date().toLocaleString('en-IN')],
      ] as Array<[string, string | number]> },
      {
        title: 'Partners',
        columns: [
          { key: 'organisation', label: 'Organisation' },
          { key: 'contact', label: 'Contact Person' },
          { key: 'phone', label: 'Phone' },
          { key: 'email', label: 'Email' },
          { key: 'status', label: 'Status' },
          { key: 'enquiries', label: 'Enquiries' },
          { key: 'pipeline', label: 'Pipeline Value' },
          { key: 'won', label: 'Won Value' },
        ],
        rows: filtered.map((c: any) => {
          const st = statsOf(c.id);
          return {
            organisation: c.organization, contact: c.contact_person || '',
            phone: c.phone || '', email: c.email || '', status: c.status,
            enquiries: st.enquiries, pipeline: st.pipeline, won: st.won,
          };
        }),
      },
      {
        title: 'Partner-Sourced Leads',
        columns: [
          { key: 'partner', label: 'Partner' },
          { key: 'lead', label: 'Lead' },
          { key: 'contact', label: 'Contact' },
          { key: 'stage', label: 'Stage' },
          { key: 'value', label: 'Order Value' },
          { key: 'created', label: 'Created' },
        ],
        rows: filtered.flatMap((c: any) => leadsOf(c.id).map((l) => ({
          partner: c.organization, lead: l.organization, contact: l.contact_name,
          stage: l.stage, value: l.purchase_order?.value || 0,
          created: l.created_at ? l.created_at.slice(0, 10) : '',
        }))),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }], [filtered, channels, totals, search]);

  // ─── One partner, on its own ───────────────────────────────
  if (open) {
    const s = statsOf(open.id);
    const linked = leadsOf(open.id);
    return (
      <div className="page-column">
        <PageHeader
          title={open.organization}
          purpose={[open.contact_person, open.phone, open.email].filter(Boolean).join(' · ') || 'No contact details yet'}
          back={{ label: 'All Channel Partners', onClick: () => setOpenId(null) }}
          actions={
            <button
              onClick={() => setShowMtg(open.id)}
              className="px-3 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              Log A Meeting
            </button>
          }
        />

        <Card className="mb-4">
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Total Enquiries" value={String(s.enquiries)} />
            <Stat label="Pipeline Value" value={fmtCur(s.pipeline)} />
            <Stat label="Won Value" value={fmtCur(s.won)} tone={s.won > 0 ? 'positive' : 'neutral'} />
          </div>
          {open.notes && (
            <p className="text-[12px] text-muted-foreground mt-4 pt-4 border-t border-ink-soft/60 whitespace-pre-wrap">
              {open.notes}
            </p>
          )}
        </Card>

        <Card title="Enquiries" subtitle="Leads this partner brought in" padded={false}>
          {linked.length === 0 ? (
            <div className="px-5 pb-5">
              <EmptyState
                title="No Enquiries Yet"
                hint="A lead counts here when its source is Channel Partner and this partner is selected on it."
              />
            </div>
          ) : (
            <Table head={<><Th>Lead</Th><Th>Contact</Th><Th>Stage</Th><Th align="right">Order Value</Th><Th align="right">Created</Th></>}>
              {linked.map((l) => (
                <Tr key={l.id} onClick={() => navigate(`/crm/${l.id}`)}>
                  <Td>{l.organization}</Td>
                  <Td muted>{l.contact_name}</Td>
                  <Td muted>{l.stage}</Td>
                  <Td align="right">{l.purchase_order ? fmtCur(l.purchase_order.value) : '—'}</Td>
                  <Td align="right" muted>{fmtDate(l.created_at)}</Td>
                </Tr>
              ))}
            </Table>
          )}
        </Card>

        {showMtg && <MeetingModal
          inp={inp} lbl={lbl} form={mtgForm} setForm={setMtgForm}
          onClose={() => setShowMtg(null)} onSave={() => logMeeting(showMtg)}
          partnerName={open.organization}
        />}
      </div>
    );
  }

  // ─── Every partner ───────────────────────────────────
  return (
    <div className="page-column">
      <PageHeader
        exportPages={exportPages}
        title="Channel Partners"
        purpose={`${channels.length} partner${channels.length === 1 ? '' : 's'} · ${totals.enquiries} enquiries · ${fmtCur(totals.won)} won`}
        actions={
          <>
            <button
              onClick={() => setShowBulk(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <Upload className="w-3.5 h-3.5" /> Bulk Upload
            </button>
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add Partner
            </button>
          </>
        }
      />

      <Card padded={false}>
        <div className="flex items-center gap-2 px-5 py-3.5">
          <div className="relative flex-1 max-w-[260px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Partners"
              className={`${controlClass} w-full pl-8`}
            />
          </div>
          <span className="text-[11px] text-muted-foreground ml-auto">{filtered.length} shown</span>
        </div>

        {filtered.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              title={channels.length === 0 ? 'No Channel Partners Yet' : 'No Partners Match'}
              hint={channels.length === 0
                ? 'Add one, or upload a sheet of them.'
                : 'Try clearing the search above.'}
            />
          </div>
        ) : (
          <div className="border-t border-ink-soft/60">
            <Table head={<><Th>Partner</Th><Th align="right">Enquiries</Th><Th align="right">Pipeline Value</Th><Th align="right">Won Value</Th></>}>
              {filtered.map((cp) => {
                const s = statsOf(cp.id);
                return (
                  <Tr key={cp.id} onClick={() => setOpenId(cp.id)}>
                    <Td>
                      <div className="text-[12.5px] font-medium">{cp.organization}</div>
                      {cp.contact_person && <div className="text-[11px] text-muted-foreground mt-0.5">{cp.contact_person}</div>}
                    </Td>
                    <Td align="right">{s.enquiries}</Td>
                    <Td align="right">{s.pipeline ? fmtCur(s.pipeline) : '—'}</Td>
                    <Td align="right" className={s.won ? 'text-green-600 dark:text-green-400 font-medium' : ''}>
                      {s.won ? fmtCur(s.won) : '—'}
                    </Td>
                  </Tr>
                );
              })}
            </Table>
          </div>
        )}
      </Card>

      {/* Add partner */}
      {showAdd && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim p-4" onClick={() => setShowAdd(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(460px,100%)] shadow-2xl p-5">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-[15px] font-bold tracking-tight">Add Channel Partner</h3>
              <button onClick={() => setShowAdd(false)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className={lbl}>Organisation <Req /></label>
                <input value={form.organization} onChange={(e) => setForm((p) => ({ ...p, organization: e.target.value }))} className={inp} autoFocus />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lbl}>Contact Person</label>
                  <input value={form.contact_person} onChange={(e) => setForm((p) => ({ ...p, contact_person: e.target.value }))} className={inp} />
                </div>
                <div>
                  <label className={lbl}>Phone</label>
                  <PhoneInputIN value={form.phone} onChange={(v) => setForm((p) => ({ ...p, phone: v }))} />
                </div>
              </div>
              <div>
                <label className={lbl}>Email</label>
                <EmailInput value={form.email} onChange={(v) => setForm((p) => ({ ...p, email: v }))} />
              </div>
              <NotesField
                label="Notes"
                value={form.notes}
                onChange={(v) => setForm((p) => ({ ...p, notes: v }))}
                className={inp}
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowAdd(false)} className="px-3 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted transition-colors">Cancel</button>
              <button onClick={addPartner} disabled={!form.organization.trim()}
                className="px-4 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition-colors">
                Add Partner
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk upload */}
      {showBulk && (
        <BulkUploadPanel<ChannelPartner>
          title="Bulk Upload Channel Partners"
          whatFor="Download the sheet, fill in one partner per row, and upload it back."
          onGetSheet={() => downloadChannelPartnerSheet(masters())}
          onParse={(data) => parseChannelPartnerSheet(data, masters())}
          onImport={(records) => { records.forEach((c) => store.addChannel(c)); return records.length; }}
          onClose={() => setShowBulk(false)}
        />
      )}
    </div>
  );
}

function MeetingModal({
  inp, lbl, form, setForm, onClose, onSave, partnerName,
}: {
  inp: string; lbl: string;
  form: { date: string; time: string; notes: string };
  setForm: (f: { date: string; time: string; notes: string }) => void;
  onClose: () => void; onSave: () => void; partnerName: string;
}) {
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center scrim p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(420px,100%)] shadow-2xl p-5">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-[15px] font-bold tracking-tight">Log A Meeting</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{partnerName}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Date <Req /></label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inp} />
            </div>
            <div>
              <label className={lbl}>Time</label>
              <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className={inp} />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={lbl.replace(' mb-1', '')}>Meeting Notes</label>
              <MicButton value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />
            </div>
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3}
              className={`${inp} resize-y`} placeholder="What was discussed — type or dictate" />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="px-3 py-1.5 rounded-md text-[11.5px] font-medium text-muted-foreground hover:bg-muted transition-colors">Cancel</button>
          <button onClick={onSave} disabled={!form.date}
            className="px-4 py-1.5 rounded-md text-[11.5px] font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition-colors">
            Log Meeting
          </button>
        </div>
      </div>
    </div>
  );
}
