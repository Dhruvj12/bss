import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAppStore } from '@/hooks/useAppStore';
import { PageHeader, SectionLabel } from '@/components/shared/Page';
import { CompanySection } from './CompanySection';
import { DropdownMasters } from './DropdownMasters';
import { ProductMaster } from './ProductMaster';
import { ResolutionMaster } from './ResolutionMaster';
import { EmailSection } from './EmailSection';
import { TargetAdmin } from './TargetAdmin';
import { BulkUploadSection } from './BulkUploadSection';
import { DemoDataSection } from './DemoDataSection';
import { NotificationRules } from './NotificationRules';
import { PaymentTermsMaster } from './PaymentTermsMaster';
import { DocumentLibrary } from './DocumentLibrary';
import { WorkflowEngine } from './WorkflowEngine';
import { FormConfig } from './FormConfig';
import { VerticalsMaster } from './VerticalsMaster';
import { EntitiesMaster } from './EntitiesMaster';
import { SetupMasters } from './SetupMasters';
import { ToolGuide, ToolGuideBanner } from './guide/ToolGuide';
import {
  ChevronRight, Sparkles, Building2, Building, Layers, Package, Flag, CreditCard,
  FileText, ClipboardList, CalendarCheck, ListChecks, Workflow, List, Mail, Bell, Upload, BookOpen, FlaskConical,
} from 'lucide-react';

/**
 * Business Configuration Center.
 *
 * Instead of sixteen tabs competing for attention, configuration is grouped
 * the way the business is: the hierarchy first (Entity → Vertical → Product),
 * then the people, then how the system behaves. Each section opens as its own
 * page with a way back — one screen, one job.
 */

interface Section {
  key: string;
  label: string;
  blurb: string;
  /** Every setting gets a face, so the grid is scanned rather than read. */
  icon: React.ElementType;
  render: () => JSX.Element;
}

const GROUPS: { title: string; note: string; sections: Section[] }[] = [
  {
    title: 'Business Hierarchy',
    note: 'Verticals belong to entities. Products belong to verticals. Set them up in that order.',
    sections: [
      { key: 'setup', icon: Sparkles, label: 'Guided Setup', blurb: 'Set everything up step by step', render: () => <SetupMasters /> },
      { key: 'company', icon: Building2, label: 'Company', blurb: 'Name, address, branding and tax details', render: () => <CompanySection /> },
      { key: 'entities', icon: Building, label: 'Entities', blurb: 'The legal companies you trade as', render: () => <EntitiesMaster /> },
      { key: 'verticals', icon: Layers, label: 'Verticals', blurb: 'Business lines within each entity', render: () => <VerticalsMaster /> },
      { key: 'products', icon: Package, label: 'Products / Services', blurb: 'What each vertical sells', render: () => <ProductMaster /> },
    ],
  },
  {
    title: 'Planning',
    // Salespersons have no page of their own — they are the first list in
    // Dropdown Management, which is where people already go to add them.
    note: 'What the team is working towards. Salespersons are added under Dropdowns.',
    sections: [
      { key: 'targets', icon: Flag, label: 'Target Plans', blurb: 'Every target that has been set', render: () => <TargetAdmin /> },
      { key: 'payment_terms', icon: CreditCard, label: 'Payment Terms', blurb: 'Credit periods and payment schedules', render: () => <PaymentTermsMaster /> },
      { key: 'partners_docs', icon: FileText, label: 'Company Documents', blurb: 'Brochures, profiles and certificates', render: () => <DocumentLibrary /> },
    ],
  },
  {
    title: 'Forms & Workflow',
    note: 'How the application behaves as work moves through it.',
    sections: [
      { key: 'lead_config', icon: ClipboardList, label: 'Lead Form', blurb: 'Fields captured when a lead is created', render: () => <FormConfig type="lead" /> },
      { key: 'meeting_config', icon: CalendarCheck, label: 'Meeting Form', blurb: 'Fields captured against a meeting', render: () => <FormConfig type="meeting" /> },
      { key: 'resolutions', icon: ListChecks, label: 'Resolutions', blurb: 'Outcomes available at each stage', render: () => <ResolutionMaster /> },
      { key: 'workflow', icon: Workflow, label: 'Workflow', blurb: 'What advances a lead automatically', render: () => <WorkflowEngine /> },
      { key: 'dropdowns', icon: List, label: 'Dropdowns', blurb: 'Sources, industries and other lists', render: () => <DropdownMasters /> },
    ],
  },
  {
    title: 'System',
    note: 'Communication and data movement.',
    sections: [
      { key: 'email', icon: Mail, label: 'Email', blurb: 'Templates and sending configuration', render: () => <EmailSection /> },
      { key: 'notifications', icon: Bell, label: 'Notifications', blurb: 'When the system should alert you', render: () => <NotificationRules /> },
      { key: 'bulk', icon: Upload, label: 'Bulk Upload', blurb: 'Import leads, products and partners', render: () => <BulkUploadSection /> },
      { key: 'demo', icon: FlaskConical, label: 'Demo Data', blurb: 'Fill the tool with a worked example, or empty it', render: () => <DemoDataSection /> },
    ],
  },
];

const GUIDE: Section = {
  key: 'guide',
  icon: BookOpen,
  label: 'Tool Guide',
  blurb: 'How the whole application works, end to end',
  render: () => <ToolGuide />,
};

const ALL_SECTIONS = [GUIDE, ...GROUPS.flatMap((g) => g.sections)];

export function AdminPage() {
  const { setActiveModule } = useAppStore();
  // The open section lives in the URL, so links from the setup wizard land
  // straight on the right page and the browser's Back button behaves.
  const [params, setParams] = useSearchParams();
  const active = params.get('tab');
  const setActive = (key: string | null) =>
    setParams(key ? { tab: key } : {}, { replace: false });
  useEffect(() => { setActiveModule('admin'); }, [setActiveModule]);

  const section = ALL_SECTIONS.find((s) => s.key === active);

  // ── A single section, on its own page ──
  if (section) {
    return (
      <div className="page-column">
        <PageHeader
          title={section.label}
          purpose={section.blurb}
          back={{ label: 'Configuration', onClick: () => setActive(null) }}
          noExport
        />
        {section.render()}
      </div>
    );
  }

  // ── The configuration center ──
  return (
    <div className="page-column">
      <PageHeader
        title="Business Configuration"
        purpose="Everything that defines how this business runs, grouped the way the business is organised."
        noExport
      />

      <ToolGuideBanner onOpen={() => setActive('guide')} />

      <div className="space-y-10">
        {GROUPS.map((group) => (
          <div key={group.title}>
            <SectionLabel>{group.title}</SectionLabel>
            <p className="text-[13px] text-muted-foreground -mt-1 mb-5 max-w-[70ch]">{group.note}</p>

            {/* Big, pressable tiles. Each one is a place to go, so it is
                given the room to say what it is for and lifts onto its lip
                when the pointer is over it. */}
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {group.sections.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={s.key}
                    onClick={() => setActive(s.key)}
                    className="group text-left rounded-2xl border-2 border-ink-soft bg-card p-5
                               transition-all hover:border-ink hover:shadow-lip hover:-translate-y-0.5
                               active:translate-y-0 active:shadow-none"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="w-11 h-11 rounded-xl border-2 border-ink-soft flex items-center justify-center flex-shrink-0 group-hover:border-bss-red transition-colors">
                        <Icon className="w-5 h-5 text-bss-red" strokeWidth={2.25} />
                      </span>
                      <ChevronRight className="w-4 h-4 mt-1 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0" />
                    </div>
                    <div className="text-[16px] font-bold mt-4 leading-tight">{s.label}</div>
                    <p className="text-[12.5px] text-muted-foreground mt-1.5 leading-snug">{s.blurb}</p>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
