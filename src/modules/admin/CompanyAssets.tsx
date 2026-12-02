import { useState } from 'react';
import { Image, Upload, X, FileText } from 'lucide-react';

const ASSET_TYPES = [
  { key: 'logo', label: 'Company Logo', desc: 'Used on quotations, invoices, and letterheads', format: 'PNG, SVG (recommended: 200x60px)' },
  { key: 'signature', label: 'Authorized Signature', desc: 'Digital signature for quotations and invoices', format: 'PNG with transparent background' },
  { key: 'letterhead', label: 'Letterhead', desc: 'Full letterhead template for documents', format: 'PDF, PNG, DOCX' },
  { key: 'stamp', label: 'Company Stamp', desc: 'Official stamp / seal image', format: 'PNG with transparent background' },
  { key: 'watermark', label: 'Watermark', desc: 'Watermark overlay for documents', format: 'PNG with transparency (30% opacity recommended)' },
  { key: 'favicon', label: 'Favicon', desc: 'Browser tab icon', format: 'PNG, ICO (32x32px)' },
];

export function CompanyAssets() {
  const [assets, setAssets] = useState<Record<string, { name: string; uploaded: string }>>({});

  function handleUpload(key: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAssets((prev) => ({ ...prev, [key]: { name: file.name, uploaded: new Date().toISOString() } }));
  }

  function removeAsset(key: string) {
    setAssets((prev) => { const n = { ...prev }; delete n[key]; return n; });
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <Image className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">Company Assets</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">Upload company branding assets used across quotations, invoices, email signatures, and documents.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {ASSET_TYPES.map(({ key, label, desc, format }) => (
          <div key={key} className="card-bold p-5">
            <h4 className="text-xs font-bold mb-0.5">{label}</h4>
            <p className="text-[10px] text-muted-foreground mb-2">{desc}</p>
            
            {assets[key] ? (
              <div className="flex items-center justify-between bg-green-50 dark:bg-green-950/20 rounded-lg p-2.5">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-green-600" />
                  <div>
                    <div className="text-[11px] font-semibold text-green-700 dark:text-green-400">{assets[key].name}</div>
                    <div className="text-[9px] text-green-600">Uploaded</div>
                  </div>
                </div>
                <button onClick={() => removeAsset(key)} className="text-green-400 hover:text-bss-red transition"><X className="w-3.5 h-3.5" /></button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center py-4 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-bss-red/40 hover:bg-red-50/10 dark:hover:bg-red-950/5 transition">
                <Upload className="w-5 h-5 text-muted-foreground mb-1" />
                <span className="text-[10px] text-muted-foreground font-semibold">Click To Upload</span>
                <span className="text-[8px] text-muted-foreground mt-0.5">{format}</span>
                <input type="file" className="hidden" onChange={(e) => handleUpload(key, e)} />
              </label>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
