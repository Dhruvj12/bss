import { useState, useMemo } from 'react';
import { useDataStore } from '@/services/dataStore';
import { Save, Building2, Mic } from 'lucide-react';
import { COUNTRIES, STATES, CITIES } from '@/utils/locationData';
import { PhoneInputIN, EmailInput } from '@/components/shared/PhoneEmailInputs';
import { Req } from '@/components/shared/Req';
import { geminiApiKey, setGeminiApiKey, dictationEngine } from '@/services/dictation';
import { Select } from '@/components/shared/Select';

export function CompanySection() {
  const { company, updateCompany } = useDataStore();
  const [form, setForm] = useState({ ...company, country: (company as any).country || 'India' });
  const [saved, setSaved] = useState(false);
  /** Typed, but not yet a whole GSTIN. */
  const gstinShort = !!form.gstin && form.gstin.length > 0 && form.gstin.length < 15;
  const [emailValid, setEmailValid] = useState(true);
  const [phoneValid, setPhoneValid] = useState(true);

  // A key built into the application at deploy time cannot be edited here.
  const envKeyInUse = !!(import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  const [geminiKey, setGeminiKey] = useState(envKeyInUse ? '' : geminiApiKey());
  const [keySaved, setKeySaved] = useState(false);
  // Re-read after a save so the line below reports what will actually be used.
  const engine = useMemo(() => dictationEngine(), [keySaved]);

  function handleSave() {
    updateCompany(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));
  const inp = "w-full px-2.5 py-2 rounded-md border border-border text-xs bg-card  focus:outline-none focus:ring-2 focus:ring-bss-red/20 transition";
  const lbl = "block text-[11px] font-semibold text-foreground mb-1";

  return (
    <div className="card-bold p-6">
      <div className="flex items-center gap-2 mb-4">
        <Building2 className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">Company Details</h3>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        <div className="col-span-2">
          <label className={lbl}>Company Name <Req /></label>
          <input value={form.company_name} onChange={(e) => set('company_name', e.target.value)} className={inp} />
        </div>

        <div>
          <label className={lbl}>Country</label>
          <Select value={(form as any).country || 'India'} onChange={(e) => { set('country', e.target.value); set('state', ''); set('city', ''); }} className={inp}>
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </div>
        <div>
          <label className={lbl}>State</label>
          <Select value={form.state || ''} onChange={(e) => { set('state', e.target.value); set('city', ''); }} className={inp}>
            <option value="">Select State...</option>
            {(STATES[(form as any).country || 'India'] || []).map((s) => <option key={s}>{s}</option>)}
          </Select>
        </div>
        <div>
          <label className={lbl}>City</label>
          <Select value={form.city || ''} onChange={(e) => set('city', e.target.value)} className={inp}>
            <option value="">Select City...</option>
            {(CITIES[form.state || ''] || []).map((c) => <option key={c}>{c}</option>)}
          </Select>
        </div>
        <div>
          <label className={lbl}>Pincode</label>
          <input value={form.pincode || ''} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))} className={inp} maxLength={6} placeholder="6 Digits" />
        </div>
        <div>
          <label className={lbl}>Phone</label>
          <PhoneInputIN value={form.phone || ''} onChange={(v) => set('phone', v)} onValid={setPhoneValid} />
        </div>
        <div>
          <label className={lbl}>Email</label>
          <EmailInput value={form.email || ''} onChange={(v) => set('email', v)} onValid={setEmailValid} />
        </div>
        <div>
          <label className={lbl}>Website</label>
          <input value={form.website || ''} onChange={(e) => set('website', e.target.value)} className={inp} placeholder="www.company.com" />
        </div>
        <div>
          <label className={lbl}>GSTIN</label>
          {/* Fifteen characters, no more — a GSTIN has a fixed shape, so the
              field simply will not hold anything longer, and says so once
              something shorter has been typed. */}
          <input
            value={form.gstin || ''}
            onChange={(e) => set('gstin', e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))}
            className={`${inp} ${gstinShort ? '!border-bss-red' : ''}`}
            placeholder="22AAAAA0000A1Z5"
            maxLength={15}
          />
          <div className="text-[10px] mt-0.5 text-muted-foreground">
            {gstinShort
              ? <span className="text-bss-red font-semibold">A GSTIN Is 15 Characters — {(form.gstin || '').length} So Far</span>
              : <>{(form.gstin || '').length}/15</>}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3 mt-5">
        <button
          onClick={handleSave}
          disabled={!emailValid || !phoneValid || gstinShort}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Save className="w-3.5 h-3.5" /> Save Changes
        </button>
        {saved && <span className="text-xs text-green-600 font-semibold">✓ Saved</span>}
      </div>
      <p className="text-[10px] text-muted-foreground mt-3">
        Note: Company Phone, Email, Website, and GSTIN will automatically appear in the "Contact Us" footer of every outgoing email.
      </p>

      {/* ── Voice dictation ──────────────────────────────────
          Every Notes field in the application carries a microphone. It
          transcribes with Gemini when a key is here, and falls back to the
          browser's own speech recognition when it is not. */}
      <div className="mt-6 pt-5 border-t border-border">
        <div className="flex items-center gap-2 mb-1">
          <Mic className="w-4 h-4 text-bss-red" />
          <h3 className="text-sm font-bold">Voice Dictation</h3>
        </div>
        <p className="text-[11px] text-muted-foreground mb-3">
          Paste a Google Gemini API key to dictate into any Notes field. The key is kept in this browser only and is
          never sent anywhere except to Google when you dictate. Without a key, dictation still works in Chrome and
          Edge using the browser's own speech recognition.
        </p>
        <div className="flex gap-2 items-end flex-wrap">
          <div className="flex-1 min-w-[240px]">
            <label className={lbl}>Gemini API Key</label>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              className={inp}
              placeholder={envKeyInUse ? 'Set for the whole application in .env' : 'AIza…'}
              disabled={envKeyInUse}
            />
          </div>
          <button
            onClick={() => { setGeminiApiKey(geminiKey); setKeySaved(true); setTimeout(() => setKeySaved(false), 2000); }}
            disabled={envKeyInUse}
            className="px-4 py-2 rounded-md text-xs font-semibold bg-bss-red text-white hover:bg-red-700 disabled:opacity-40 transition"
          >
            Save Key
          </button>
          {keySaved && <span className="text-xs text-green-600 font-semibold pb-2">✓ Saved</span>}
        </div>
        <p className="text-[10px] text-muted-foreground mt-2">
          Currently dictating with: <strong className="text-foreground">
            {engine === 'gemini' ? 'Gemini' : engine === 'browser' ? "the browser's speech recognition" : 'nothing — no key, and this browser has no speech recognition'}
          </strong>
        </p>
      </div>
    </div>
  );
}
