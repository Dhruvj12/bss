import { STAGE_COLORS, CRM_STAGES, type CRMStage, type Resolution } from '@/types';
import { ArrowRight, X, AlertTriangle, Zap } from 'lucide-react';

interface ResolutionPopupProps {
  fromStage: CRMStage;
  toStage: CRMStage;
  resolutions: Resolution[];
  onSelect: (resolution: Resolution) => void;
  onCancel: () => void;
  onProspect?: () => void; // called when "Prospect" shortcut is clicked
}

export function ResolutionPopup({ fromStage, toStage, resolutions, onSelect, onCancel, onProspect }: ResolutionPopupProps) {
  const fromColor = STAGE_COLORS[fromStage];
  const toColor = STAGE_COLORS[toStage];

  // Show "Move to Prospect" shortcut only when we're in Lead stage
  const showProspectShortcut = fromStage === 'Lead';

  const handleProspect = () => {
    // Create a synthetic "Prospect" resolution that advances stage
    const prospectResolution: Resolution = {
      id: 'prospect-advance',
      stage: 'Lead',
      name: 'Prospect',
      code: 'Prospect - L',
      advances_stage: true,
      is_active: true,
      sort_order: 0,
      created_at: new Date().toISOString(),
    };
    onSelect(prospectResolution);
    onProspect?.();
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center scrim" onClick={onCancel}>
      <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-xl w-[min(440px,95%)] shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-border">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold">Select Resolution</h3>
            <button onClick={onCancel} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
          {/* Stage transition indicator */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-1 rounded-md text-[11px] font-bold" style={{ background: fromColor + '18', color: fromColor }}>
              {fromStage}
            </span>
            <ArrowRight className="w-4 h-4 text-muted-foreground" />
            <span className="inline-flex items-center px-2 py-1 rounded-md text-[11px] font-bold" style={{ background: toColor + '18', color: toColor }}>
              {toStage}
            </span>
          </div>
        </div>

        {/* Prospect shortcut — only in Lead stage */}
        {showProspectShortcut && (
          <div className="px-5 pt-3 pb-1">
            <button
              onClick={handleProspect}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border-2 border-violet-400/60 bg-violet-50 dark:bg-violet-950/20 hover:border-violet-500 hover:bg-violet-100 dark:hover:bg-violet-950/40 transition-all text-left group"
            >
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-violet-600" />
                <div>
                  <div className="text-xs font-bold text-violet-700 dark:text-violet-300">Prospect</div>
                  <div className="text-[10px] text-violet-500 dark:text-violet-400">Move Lead To Prospect Stage</div>
                </div>
              </div>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-300 border border-violet-300 dark:border-violet-700">
                ADVANCE STAGE
              </span>
            </button>
            {resolutions.length > 0 && (
              <div className="flex items-center gap-2 my-2.5">
                <div className="flex-1 h-px bg-border" />
                <span className="text-[10px] text-muted-foreground font-medium">Or Select Resolution</span>
                <div className="flex-1 h-px bg-border" />
              </div>
            )}
          </div>
        )}

        {/* Resolution options */}
        <div className="px-5 pb-3" style={{ paddingTop: showProspectShortcut ? 0 : undefined }}>
          {!showProspectShortcut && (
            <p className="text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              A resolution must be selected before moving this lead.
            </p>
          )}
          {resolutions.length > 0 && (
            <div className="space-y-1.5">
              {resolutions.map((r) => (
                <button
                  key={r.id}
                  onClick={() => onSelect(r)}
                  className="flex items-center justify-between w-full px-3 py-2.5 rounded-lg border border-border hover:border-bss-red/40 hover:bg-red-50/30 dark:hover:bg-red-950/10 transition-all text-left group"
                >
                  <div>
                    <div className="text-xs font-semibold group-hover:text-bss-red transition-colors">
                      {r.name}
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono">
                      {r.code}
                    </div>
                  </div>
                  {r.advances_stage && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-green-50 dark:bg-green-950/30 text-green-600">
                      ADVANCES
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
          {resolutions.length === 0 && !showProspectShortcut && (
            <div className="text-center py-6 text-sm text-muted-foreground">
              No resolutions configured for {toStage} stage.
              <br />
              <span className="text-xs">Add resolutions in Admin → Resolution Masters.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border">
          <button
            onClick={onCancel}
            className="w-full px-3 py-2 rounded-lg text-xs font-semibold border border-border hover:bg-muted transition-colors"
          >
            Cancel — Keep in {fromStage}
          </button>
        </div>
      </div>
    </div>
  );
}
