import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { BULK_UPLOAD_ENTITIES } from '@/constants';
import { uid } from '@/utils';
import { Upload, FileSpreadsheet, Clock } from 'lucide-react';
import { BulkUploadPanel } from '@/components/shared/BulkUploadPanel';
import {
  downloadLeadSheet, parseLeadSheet,
  downloadChannelPartnerSheet, parseChannelPartnerSheet,
  downloadMeetingSheet, parseMeetingSheet,
  downloadProductSheet, parseProductSheet,
  type Masters, type ParsedSheet,
} from '@/services/bulkUpload';
import type { Lead, ChannelPartner, Meeting, Product } from '@/types';

/**
 * ADMIN → BULK UPLOAD
 *
 * Every entity here has a real, validating importer that actually writes to
 * the store. All four go through the same five steps and the same panel:
 *
 *     Get Sheet → Upload Excel → Preview → Validate → Import
 *
 * so there is one bulk-upload experience in the application, not one per
 * screen. The sheet handed out carries in-cell dropdowns built from the
 * masters already configured, and nothing is written until the preview has
 * been seen and the import confirmed.
 */

/** The live store, as the panel's importers write through it. */
type Store = ReturnType<typeof useDataStore.getState>;

/** What each entity hands the shared panel. */
interface Importer {
  title: string;
  whatFor: string;
  /** Why you would reach for this sheet, shown on the chooser tile. */
  blurb: string;
  getSheet: (m: Masters) => Promise<void>;
  parse: (data: ArrayBuffer, m: Masters) => ParsedSheet<any>;
  save: (records: any[], store: Store) => void;
}

const IMPORTERS: Record<string, Importer> = {
  Lead: {
    title: 'Bulk Upload Leads',
    whatFor: 'Download the sheet, fill in one lead per row, and upload it back.',
    blurb: 'Organisation, Contact, Source, Products',
    getSheet: (m) => downloadLeadSheet(m),
    parse: (d, m) => parseLeadSheet(d, m),
    save: (records: Lead[], store) => records.forEach((l) => store.addLead(l)),
  },
  Meeting: {
    title: 'Bulk Upload Meetings',
    whatFor: 'Download the sheet, fill in one meeting per row, and upload it back.',
    blurb: 'Date, Customer, Type, Outcome',
    getSheet: (m) => downloadMeetingSheet(m),
    parse: (d, m) => parseMeetingSheet(d, m),
    save: (records: Meeting[], store) => records.forEach((x) => store.addMeeting(x)),
  },
  Product: {
    title: 'Bulk Upload Products / Services',
    whatFor: 'Download the sheet, fill in one product or service per row, and upload it back.',
    blurb: 'Name, Vertical, Price, Description',
    getSheet: (m) => downloadProductSheet(m),
    parse: (d, m) => parseProductSheet(d, m),
    save: (records: Product[], store) => records.forEach((p) => store.addProduct(p)),
  },
  'Channel Partner': {
    title: 'Bulk Upload Channel Partners',
    whatFor: 'Download the sheet, fill in one partner per row, and upload it back.',
    blurb: 'Organisation, Contact, Products, Targets',
    getSheet: (m) => downloadChannelPartnerSheet(m),
    parse: (d, m) => parseChannelPartnerSheet(d, m),
    save: (records: ChannelPartner[], store) => records.forEach((c) => store.addChannel(c)),
  },
};

export function BulkUploadSection() {
  const store = useDataStore();
  const { importHistory, addImportRecord } = store;

  /** The masters a sheet's dropdowns are built from, and validated against. */
  const masters = (): Masters => ({
    salespersons: store.salespersons,
    sources: store.sources,
    industries: store.industries,
    regions: store.regions,
    priorities: store.priorities,
    products: store.products,
    channels: store.channels,
    leads: store.leads,
    verticals: store.verticals || [],
    meetings: store.meetings,
  });

  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);
  const active = selectedEntity ? IMPORTERS[selectedEntity] : null;

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <Upload className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">Bulk Upload</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Import records from an Excel sheet with preview, validation and duplicate detection.
        Download the sheet first — it arrives with dropdowns built from your masters, so nothing can be mistyped.
      </p>
      <div className="card-quiet px-3.5 py-2.5 mb-4 text-[11.5px] text-muted-foreground">
        Setting up for the first time? Use <strong>Admin → Setup Masters</strong> instead — one workbook populates every
        master at once, in hierarchy order (Entities → Verticals → Products).
      </div>

      {/* Which records are arriving by the sheet-load */}
      {!selectedEntity && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {BULK_UPLOAD_ENTITIES.map((entity) => (
            <button
              key={entity}
              onClick={() => setSelectedEntity(entity)}
              className="bg-card rounded-xl border border-dashed border-gray-300 dark:border-gray-600 p-5 text-center hover:border-bss-red hover:bg-red-50/20 dark:hover:bg-red-950/10 transition-colors"
            >
              <FileSpreadsheet className="w-6 h-6 mx-auto mb-2 text-muted-foreground" />
              <div className="text-xs font-semibold">{entity}</div>
              <div className="text-[9.5px] text-muted-foreground mt-0.5">
                {IMPORTERS[entity]?.blurb || 'Sheet With Dropdowns · Validated'}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* One panel, whichever was chosen. */}
      {active && (
        <BulkUploadPanel
          title={active.title}
          whatFor={active.whatFor}
          onGetSheet={() => active.getSheet(masters())}
          onParse={(data) => active.parse(data, masters())}
          onImport={(records) => {
            active.save(records, store);
            addImportRecord({
              id: uid(),
              entity: selectedEntity,
              count: records.length,
              date: new Date().toISOString(),
              status: 'completed',
            });
            return records.length;
          }}
          onClose={() => setSelectedEntity(null)}
        />
      )}

      {/* Import History */}
      {(importHistory || []).length > 0 && (
        <div className="mt-6">
          <h4 className="text-xs font-bold mb-2 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-muted-foreground" /> Import History
          </h4>
          <div className="border border-border rounded-lg overflow-hidden">
            {(importHistory || []).map((r: any) => (
              <div key={r.id} className="flex justify-between items-center px-3 py-2 border-b border-border/50 last:border-0 text-xs">
                <div><strong>{r.entity}</strong> · {r.count} rows</div>
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-green-50 dark:bg-green-950/20 text-green-600">{r.status}</span>
                  <span className="text-[10px] text-muted-foreground">{new Date(r.date).toLocaleDateString('en-IN')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
