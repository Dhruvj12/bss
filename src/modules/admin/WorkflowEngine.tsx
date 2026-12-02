import { useState } from 'react';
import { useDataStore } from '@/services/dataStore';
import { CRM_STAGES, STAGE_COLORS, type CRMStage } from '@/types';
import { GitBranch, ArrowRight, Check, AlertTriangle } from 'lucide-react';

interface WorkflowRule {
  id: string;
  fromStage: CRMStage;
  resolution: string;
  toStage: CRMStage;
  mandatoryFields: string[];
  autoNotify: boolean;
  autoNextAction?: string;
}

const FIELD_OPTIONS = ['contact_phone', 'contact_email', 'product_ids', 'follow_up_date', 'bant_budget', 'bant_authority', 'bant_need', 'bant_timeline', 'notes', 'address', 'department'];

export function WorkflowEngine() {
  const { resolutions } = useDataStore();

  // Build rules from resolutions
  const rules: WorkflowRule[] = resolutions.filter((r) => r.advances_stage).map((r) => {
    const fromIdx = CRM_STAGES.indexOf(r.stage);
    const toStage = fromIdx < CRM_STAGES.length - 1 ? CRM_STAGES[fromIdx + 1] : r.stage;
    return {
      id: r.id,
      fromStage: r.stage,
      resolution: r.name,
      toStage,
      mandatoryFields: [],
      autoNotify: true,
      autoNextAction: undefined,
    };
  });

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <GitBranch className="w-4 h-4 text-bss-red" />
        <h3 className="text-sm font-bold">Workflow Engine</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Stage transition rules are automatically derived from Resolution Masters. Resolutions marked "Advances" define the workflow. Edit resolutions to change the flow.
      </p>

      {/* Visual workflow */}
      <div className="card-bold p-5 mb-4">
        <h4 className="text-xs font-bold mb-3">Stage Flow</h4>
        <div className="flex items-center gap-1 flex-wrap">
          {CRM_STAGES.map((st, i) => (
            <div key={st} className="flex items-center gap-1">
              <div className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: STAGE_COLORS[st] + '18', color: STAGE_COLORS[st] }}>
                {st}
              </div>
              {i < CRM_STAGES.length - 1 && <ArrowRight className="w-4 h-4 text-muted-foreground" />}
            </div>
          ))}
        </div>
      </div>

      {/* Transition rules */}
      <div className="card-bold p-5">
        <h4 className="text-xs font-bold mb-3">Advancement Rules ({rules.length})</h4>
        {rules.length === 0 && (
          <div className="flex items-center gap-2 py-4 text-xs text-amber-600">
            <AlertTriangle className="w-4 h-4" />
            No advancing resolutions configured. Add resolutions with "Advances" flag in Resolution Masters.
          </div>
        )}
        <div className="space-y-2">
          {rules.map((rule) => (
            <div key={rule.id} className="flex items-center gap-3 py-2 px-3 rounded-lg border border-border hover:bg-muted/20 transition">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold" style={{ background: STAGE_COLORS[rule.fromStage] + '18', color: STAGE_COLORS[rule.fromStage] }}>{rule.fromStage}</span>
              <div className="flex-1">
                <div className="text-xs font-semibold">{rule.resolution}</div>
                <div className="text-[9px] text-muted-foreground">Advances To Next Stage</div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="px-2 py-0.5 rounded text-[10px] font-bold" style={{ background: STAGE_COLORS[rule.toStage] + '18', color: STAGE_COLORS[rule.toStage] }}>{rule.toStage}</span>
              <div className="flex items-center gap-1">
                {rule.autoNotify && <span className="text-[8px] font-bold px-1 py-0.5 rounded bg-blue-50 dark:bg-blue-950/20 text-blue-600">NOTIFY</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Non-advancing resolutions */}
      <div className="card-bold p-5 mt-4">
        <h4 className="text-xs font-bold mb-3">Status Resolutions (Non-Advancing)</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
          {CRM_STAGES.map((stage) => {
            const stageRes = resolutions.filter((r) => r.stage === stage && !r.advances_stage && r.is_active);
            if (stageRes.length === 0) return null;
            return (
              <div key={stage} className="border border-border rounded-lg p-2.5">
                <div className="text-[10px] font-bold mb-1" style={{ color: STAGE_COLORS[stage] }}>{stage}</div>
                {stageRes.map((r) => (
                  <div key={r.id} className="text-[10px] text-muted-foreground py-0.5">{r.name} <span className="font-mono text-[8px]">({r.code})</span></div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
