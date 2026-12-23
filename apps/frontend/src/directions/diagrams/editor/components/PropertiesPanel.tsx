// Подмодуль diagrams: Отвечает за правую панель свойств редактора: выбирает раздел под тип выбранного элемента
// или группу. Рендерится только когда есть выбор; сами поля живут в properties/.

import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';
import type { NodeGeometryPatch } from '@/directions/diagrams/canvas/config/nodeGeometry';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
  CanvasFrameData,
  CanvasNodeData,
  CanvasStickyData,
  CanvasTextData,
} from '@/directions/diagrams/core/model/editor';
import type {
  NodeAlignAction,
  NodeDistributeAxis,
  NodeEqualSize,
} from '@/directions/diagrams/editor/lib/nodeLayout';
import { BlockSection } from './properties/BlockSection';
import { EdgeSection } from './properties/EdgeSection';
import { FrameSection } from './properties/FrameSection';
import { GeometrySection } from './properties/GeometrySection';
import { SelectionLayoutSection } from './properties/SelectionLayoutSection';
import { StickySection } from './properties/StickySection';
import { TextSection } from './properties/TextSection';

type PropertiesPanelProps = {
  editable: boolean;
  totalSelected: number;
  isGroupSelection: boolean;
  canAlignSelection: boolean;
  canDistributeSelection: boolean;
  canArrangeFlowSelection: boolean;
  selectedNode?: CanvasFlowNode;
  selectedEdge?: CanvasFlowEdge;
  selectedPreset?: BlockPreset;
  onDeleteSelected: () => void;
  onUpdateNode: (patch: Partial<CanvasNodeData>) => void;
  onUpdateNodeField: (key: string, value: unknown) => void;
  onUpdateNodeGeometry: (patch: NodeGeometryPatch) => void;
  onUpdateTextNode: (patch: Partial<CanvasTextData>) => void;
  onUpdateStickyNode: (patch: Partial<CanvasStickyData>) => void;
  onUpdateFrameNode: (patch: Partial<CanvasFrameData>) => void;
  onAlignSelected: (action: NodeAlignAction) => void;
  onDistributeSelected: (axis: NodeDistributeAxis) => void;
  onEqualizeSelected: (dimension: NodeEqualSize) => void;
  onArrangeSelectedFlow: () => void;
  onUpdateEdgeLabel: (label: string) => void;
  onPatchEdge: (patch: Partial<CanvasFlowEdge>) => void;
  onPatchEdgeData: (patch: Partial<CanvasEdgeData>) => void;
  onSwapEdgeDirection: () => void;
  onSetEdgeAutoAttach: (enabled: boolean) => void;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
};

export function PropertiesPanel({
  editable,
  totalSelected,
  isGroupSelection,
  canAlignSelection,
  canDistributeSelection,
  canArrangeFlowSelection,
  selectedNode,
  selectedEdge,
  selectedPreset,
  onDeleteSelected,
  onUpdateNode,
  onUpdateNodeField,
  onUpdateNodeGeometry,
  onUpdateTextNode,
  onUpdateStickyNode,
  onUpdateFrameNode,
  onAlignSelected,
  onDistributeSelected,
  onEqualizeSelected,
  onArrangeSelectedFlow,
  onUpdateEdgeLabel,
  onPatchEdge,
  onPatchEdgeData,
  onSwapEdgeDirection,
  onSetEdgeAutoAttach,
  onBeginEdit,
  onEndEdit,
}: PropertiesPanelProps) {
  const { t } = useTranslation('diagrams');

  if (!selectedNode && !selectedEdge && !isGroupSelection) {
    return null;
  }

  // Общие для всех разделов правила правки: один шаг истории на фокус поля.
  const editing = {
    editable,
    onBeginEdit,
    onEndEdit,
  };

  return (
    <aside className="w-64 shrink-0 overflow-auto border-l p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
          {isGroupSelection ? t('editor.selection') : t('editor.inspector')}
        </p>
        {editable ? (
          <Button
            variant="ghost"
            size="icon"
            type="button"
            onClick={onDeleteSelected}
            aria-label={t('editor.deleteSelected')}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 />
          </Button>
        ) : null}
      </div>

      {selectedNode && !isGroupSelection ? (
        <GeometrySection
          {...editing}
          node={selectedNode}
          onUpdateGeometry={onUpdateNodeGeometry}
        />
      ) : null}

      {isGroupSelection ? (
        <SelectionLayoutSection
          editable={editable}
          totalSelected={totalSelected}
          canAlignSelection={canAlignSelection}
          canDistributeSelection={canDistributeSelection}
          canArrangeFlowSelection={canArrangeFlowSelection}
          onAlignSelected={onAlignSelected}
          onDistributeSelected={onDistributeSelected}
          onEqualizeSelected={onEqualizeSelected}
          onArrangeSelectedFlow={onArrangeSelectedFlow}
        />
      ) : selectedNode?.type === 'diagramNode' ? (
        <BlockSection
          {...editing}
          node={selectedNode}
          preset={selectedPreset}
          onUpdate={onUpdateNode}
          onUpdateField={onUpdateNodeField}
        />
      ) : selectedNode?.type === 'textNode' ? (
        <TextSection
          {...editing}
          node={selectedNode}
          onUpdate={onUpdateTextNode}
        />
      ) : selectedNode?.type === 'stickyNode' ? (
        <StickySection
          {...editing}
          node={selectedNode}
          onUpdate={onUpdateStickyNode}
        />
      ) : selectedNode?.type === 'frameNode' ? (
        <FrameSection
          {...editing}
          node={selectedNode}
          onUpdate={onUpdateFrameNode}
        />
      ) : selectedEdge ? (
        <EdgeSection
          {...editing}
          edge={selectedEdge}
          onUpdateLabel={onUpdateEdgeLabel}
          onPatch={onPatchEdge}
          onPatchData={onPatchEdgeData}
          onSwapDirection={onSwapEdgeDirection}
          onSetAutoAttach={onSetEdgeAutoAttach}
        />
      ) : null}
    </aside>
  );
}
