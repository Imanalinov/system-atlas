// Подмодуль diagrams: Отвечает за наполнение левой панели редактора: добавление, диаграммы, слои и шаги.

import { BlocksPalette } from '@/directions/diagrams/block-presets/components/BlocksPalette';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';
import { DiagramsPanel } from '@/directions/diagrams/diagram-management/components/DiagramsPanel';
import type { BoardActions } from '@/directions/diagrams/editor/hooks/useBoardActions';
import type { EditorData } from '@/directions/diagrams/editor/hooks/useEditorData';
import type { FlowPlayback } from '@/directions/diagrams/editor/hooks/useFlowPlayback';
import { PatternsPalette } from '@/directions/diagrams/patterns/components/PatternsPalette';
import type { DiagramPattern } from '@/directions/diagrams/patterns/model/types';
import { AddPanel, type AddPanelTab } from './AddPanel';
import { EditorAside } from './EditorAside';
import { FlowStepsPanel } from './FlowStepsPanel';
import { LayersPanel } from './LayersPanel';

// Запрос открыть панель добавления: счётчик позволяет повторить запрос той же вкладки.
export type AddPanelRequest = {
  tab: AddPanelTab;
  request: number;
};

type EditorSidebarProps = {
  data: EditorData;
  board: BoardActions;
  playback: FlowPlayback;
  addPanel: AddPanelRequest;
  showOnboarding: boolean;
  onAddPattern: (pattern: DiagramPattern) => void;
  onAddBlock: (preset: BlockPreset) => void;
  onCreateBlockPreset: () => void;
  onError: (message: string) => void;
};

export function EditorSidebar({
  data,
  board,
  playback,
  addPanel,
  showOnboarding,
  onAddPattern,
  onAddBlock,
  onCreateBlockPreset,
  onError,
}: EditorSidebarProps) {
  return (
    <EditorAside
      preferredPanel={
        showOnboarding || addPanel.request > 0 ? 'add' : undefined
      }
      preferredPanelRequest={addPanel.request}
      panels={{
        add: data.editable ? (
          <AddPanel
            preferredTab={addPanel.tab}
            preferredTabRequest={addPanel.request}
            templates={
              <PatternsPalette
                patterns={data.patterns}
                loaded={data.patternsLoaded}
                loadError={data.patternsError}
                onRetry={data.retryPatterns}
                onAddPattern={onAddPattern}
              />
            }
            blocks={
              <BlocksPalette
                workspaceId={data.workspaceId}
                presets={data.presets}
                categories={data.categories}
                loaded={data.presetsLoaded}
                loadError={data.presetsError}
                onRetryPresets={data.retryPresets}
                onAddBlock={onAddBlock}
                onCreateBlockPreset={onCreateBlockPreset}
                onError={onError}
              />
            }
          />
        ) : undefined,
        diagrams: data.diagramMeta.projectId ? (
          <DiagramsPanel
            projectId={data.diagramMeta.projectId}
            currentDiagramId={data.diagramMeta.id}
            editable={data.editable}
            diagrams={data.projectDiagrams}
            onCurrentRenamed={(renamed) => {
              data.setTitle(renamed.name);
              // Rename обновил updatedAt на сервере — обновляем optimistic-lock мету.
              if (renamed.updatedAt) {
                data.setDiagramMeta((current) => ({
                  ...current,
                  updatedAt: renamed.updatedAt,
                }));
              }
            }}
            onError={onError}
          />
        ) : undefined,
        layers: (
          <LayersPanel
            nodes={board.nodes}
            edges={board.edges}
            selectedNodeIds={board.selectedNodeIds}
            selectedEdgeIds={board.selectedEdgeIds}
            editable={data.editable}
            onSelectNode={board.selectOnlyNode}
            onSelectEdge={board.selectOnlyEdge}
            onRenameNode={board.renameLayerNode}
            onRenameEdge={board.renameLayerEdge}
            onToggleNodeHidden={board.toggleLayerNodeHidden}
            onToggleNodeLocked={board.toggleLayerNodeLocked}
            onToggleEdgeHidden={board.toggleLayerEdgeHidden}
            onToggleEdgeLocked={board.toggleLayerEdgeLocked}
            onReorderNode={board.reorderLayerNode}
            onReorderEdge={board.reorderLayerEdge}
          />
        ),
        steps: (
          <FlowStepsPanel
            editable={data.editable}
            nodes={board.nodes}
            edges={board.edges}
            selectedEdgeId={board.selectedEdgeId}
            activePlaybackEdgeId={playback.activeEdgeId}
            onSelectStep={(edgeId) => {
              if (data.editable) {
                board.selectFlowEdge(edgeId);
              }
              playback.selectStep(edgeId);
            }}
            onAddStep={board.addFlowStep}
            onPatchStep={board.patchFlowStep}
            onAddBranch={board.addFlowBranch}
            onAddBranchOption={board.addFlowBranchOption}
            onRemoveBranchOption={board.removeFlowBranchOption}
            onRemoveBranch={board.removeFlowBranch}
            onMoveStep={board.moveFlowStep}
            onRemoveStep={board.removeFlowStep}
            onBeginEdit={board.beginPropertyEdit}
            onEndEdit={board.endPropertyEdit}
          />
        ),
      }}
    />
  );
}
