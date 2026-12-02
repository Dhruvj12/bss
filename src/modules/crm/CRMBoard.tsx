import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  DndContext, DragOverlay, closestCorners, PointerSensor, useSensor, useSensors,
  type DragStartEvent, type DragEndEvent,
} from '@dnd-kit/core';
import { useDroppable } from '@dnd-kit/core';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { useDataStore } from '@/services/dataStore';
import { CRM_STAGES, STAGE_COLORS, type CRMStage, type Lead, type Resolution } from '@/types';
import { fmtCur, fmtDate, sum } from '@/utils';
import { GripVertical } from 'lucide-react';
import { ResolutionPopup } from './ResolutionPopup';

interface BoardProps {
  leads: Lead[];
  onLeadClick: (lead: Lead) => void;
}

export function CRMBoard({ leads, onLeadClick }: BoardProps) {
  const navigate = useNavigate();
  const { resolutions, moveLeadStage, salespersons, products } = useDataStore();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    leadId: string;
    fromStage: CRMStage;
    toStage: CRMStage;
  } | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const activeLead = activeId ? leads.find((l) => l.id === activeId) : null;

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const leadId = active.id as string;
    const toStage = over.id as CRMStage;
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.stage === toStage) return;

    setPendingMove({ leadId, fromStage: lead.stage, toStage });
  }

  function handleResolutionSelect(resolution: Resolution) {
    if (!pendingMove) return;
    // If "Prospect" shortcut was selected from Lead stage, always move to Prospect
    const targetStage: CRMStage = resolution.id === 'prospect-advance' ? 'Prospect' : pendingMove.toStage;
    const verdict = moveLeadStage(pendingMove.leadId, targetStage, resolution);
    setPendingMove(null);

    // The card springs back on its own — the board reads from the lead — so
    // all that is needed is to say why, and where to go and fix it.
    if (!verdict.ok) {
      const leadId = pendingMove.leadId;
      toast.error(verdict.reason || 'This lead cannot move on yet.', {
        description: verdict.todo,
        duration: 9000,
        action: verdict.tab
          ? { label: 'Open The Lead', onClick: () => navigate(`/crm/${leadId}?tab=${verdict.tab}`) }
          : undefined,
      });
    }
  }

  function handleResolutionCancel() {
    setPendingMove(null);
  }

  const spName = (id: string) => salespersons.find((s) => s.id === id)?.name?.split(' ')[0] || '';
  const prodName = (id: string) => products.find((p) => p.id === id)?.name?.split(' ').slice(0, 2).join(' ') || '';

  return (
    <>
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex gap-2.5 overflow-x-auto pb-4" style={{ minHeight: 400 }}>
          {CRM_STAGES.map((stage) => {
            const stageLeads = leads.filter((l) => l.stage === stage);
            const stageVal = sum(stageLeads.flatMap((l) => l.quotations || []), (q) => q.total || 0);

            return (
              <StageColumn key={stage} stage={stage} count={stageLeads.length} value={stageVal}>
                {stageLeads.map((lead) => (
                  <LeadCard
                    key={lead.id}
                    lead={lead}
                    spName={spName(lead.salesperson_id)}
                    prodNames={lead.product_ids.slice(0, 2).map(prodName)}
                    onClick={() => onLeadClick(lead)}
                  />
                ))}
                {stageLeads.length === 0 && (
                  <div className="text-center text-xs text-muted-foreground py-8 bg-muted/30 rounded-lg">
                    Drop Leads Here
                  </div>
                )}
              </StageColumn>
            );
          })}
        </div>

        <DragOverlay>
          {activeLead && (
            <div className="bg-white border-2 border-bss-red rounded-lg p-2.5 shadow-xl opacity-90 w-[210px]">
              <div className="font-bold text-xs">{activeLead.organization}</div>
              <div className="text-[10px] text-muted-foreground">{activeLead.contact_name}</div>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* Resolution Popup */}
      {pendingMove && (
        <ResolutionPopup
          fromStage={pendingMove.fromStage}
          toStage={pendingMove.toStage}
          resolutions={resolutions.filter((r) => r.stage === pendingMove.toStage && r.is_active)}
          onSelect={handleResolutionSelect}
          onCancel={handleResolutionCancel}
        />
      )}
    </>
  );
}

// ─── Stage Column (droppable) ────────────────────────────────
function StageColumn({ stage, count, value, children }: {
  stage: CRMStage; count: number; value: number; children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const color = STAGE_COLORS[stage];

  return (
    <div
      ref={setNodeRef}
      className={`flex-shrink-0 w-[220px] rounded-lg transition-colors ${isOver ? 'bg-blue-50 dark:bg-blue-950/20' : 'bg-muted/20'}`}
    >
      <div className="flex items-center gap-1.5 px-2.5 py-2 mb-1">
        <div className="w-2 h-2 rounded-full" style={{ background: color }} />
        <span className="text-xs font-bold">{stage}</span>
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: color + '18', color }}>
          {count}
        </span>
        {value > 0 && (
          <span className="text-[10px] text-muted-foreground ml-auto">{fmtCur(value)}</span>
        )}
      </div>
      <div className="px-1.5 pb-2 space-y-1.5 min-h-[100px]">
        {children}
      </div>
    </div>
  );
}

// ─── Lead Card (draggable) ───────────────────────────────────
function LeadCard({ lead, spName, prodNames, onClick }: {
  lead: Lead; spName: string; prodNames: string[]; onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: lead.id });
  const color = STAGE_COLORS[lead.stage];

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="card-quiet p-2.5 cursor-pointer hover:border-gray-300 dark:hover:border-gray-600 transition-colors group"
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold truncate">{lead.organization}</div>
          <div className="text-[10px] text-muted-foreground truncate mt-0.5">{lead.contact_name} · {lead.department}</div>
        </div>
        <div {...attributes} {...listeners} className="p-0.5 rounded hover:bg-muted opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing">
          <GripVertical className="w-3.5 h-3.5 text-muted-foreground" />
        </div>
      </div>

      {prodNames.length > 0 && (
        <div className="flex gap-1 mt-1.5 flex-wrap">
          {prodNames.map((p) => (
            <span key={p} className="text-[8px] font-semibold px-1 py-0.5 rounded bg-purple-50 dark:bg-purple-950/30 text-purple-600">
              {p}
            </span>
          ))}
          {lead.product_ids.length > 2 && (
            <span className="text-[8px] font-semibold px-1 py-0.5 rounded bg-purple-50 dark:bg-purple-950/30 text-purple-600">
              +{lead.product_ids.length - 2}
            </span>
          )}
        </div>
      )}

      <div className="flex justify-between items-center mt-2">
        <div className="text-[9px] text-muted-foreground">
          {lead.resolution_code || '—'}
        </div>
        <div className="text-[9px] text-muted-foreground">{spName}</div>
      </div>

      {lead.follow_up_date && (
        <div className={`text-[9px] mt-1 font-medium ${lead.follow_up_date <= new Date().toISOString().split('T')[0] ? 'text-bss-red' : 'text-muted-foreground'}`}>
          FU: {fmtDate(lead.follow_up_date)}
        </div>
      )}
    </div>
  );
}
