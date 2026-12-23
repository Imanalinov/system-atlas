// Подмодуль diagrams: Отвечает за единый экран диаграммы: собирает данные, действия доски, панели, холст и диалоги.
// Логика живёт в hooks/ и lib/, отрисовка областей — в components/.

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { ProjectSettingsDialog } from '@/modules/core/components/ProjectSettingsDialog';
import { canCreateProject } from '@/shared/types/roles';
import { CreateBlockPresetDialog } from '@/directions/diagrams/block-presets/components/CreateBlockPresetDialog';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';
import { CanvasRuntimeProvider } from '@/directions/diagrams/canvas/context/CanvasRuntimeProvider';
import { PresetsProvider } from '@/directions/diagrams/canvas/context/presetsContext';
import { diagramsKeys } from '@/directions/diagrams/core/api/queryKeys';
import type { AddPanelTab } from '@/directions/diagrams/editor/components/AddPanel';
import { EditorCanvas } from '@/directions/diagrams/editor/components/EditorCanvas';
import { EditorHeader } from '@/directions/diagrams/editor/components/EditorHeader';
import { EditorLoadError } from '@/directions/diagrams/editor/components/EditorLoadError';
import {
  EditorSidebar,
  type AddPanelRequest,
} from '@/directions/diagrams/editor/components/EditorSidebar';
import { PropertiesPanel } from '@/directions/diagrams/editor/components/PropertiesPanel';
import { SaveIssueBanner } from '@/directions/diagrams/editor/components/SaveIssueBanner';
import {
  SaveRecoveryDialog,
  type SaveRecoveryAction,
} from '@/directions/diagrams/editor/components/SaveRecoveryDialog';
import { UnsavedChangesDialog } from '@/directions/diagrams/editor/components/UnsavedChangesDialog';
import { useBoardActions } from '@/directions/diagrams/editor/hooks/useBoardActions';
import { useEditorData } from '@/directions/diagrams/editor/hooks/useEditorData';
import { useEditorHotkeys } from '@/directions/diagrams/editor/hooks/useEditorHotkeys';
import { useEditorOnboarding } from '@/directions/diagrams/editor/hooks/useEditorOnboarding';
import { useEditorSave } from '@/directions/diagrams/editor/hooks/useEditorSave';
import { useEditorViewport } from '@/directions/diagrams/editor/hooks/useEditorViewport';
import { useFlowPlayback } from '@/directions/diagrams/editor/hooks/useFlowPlayback';
import { useUnsavedChangesGuard } from '@/directions/diagrams/editor/hooks/useUnsavedChangesGuard';
import { applyPublication } from '@/directions/diagrams/editor/lib/diagramMeta';
import { getEditorStatusKey } from '@/directions/diagrams/editor/lib/editorStatus';
import { editorCanvasActions } from '@/directions/diagrams/editor/model/editorCanvasActions';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import { PublishDialog } from '@/directions/diagrams/publishing/components/PublishDialog';

export function EditorPage() {
  const { t } = useTranslation('diagrams');
  const { diagramId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isProjectSettingsOpen, setIsProjectSettingsOpen] = useState(false);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isCreateBlockPresetOpen, setIsCreateBlockPresetOpen] = useState(false);
  const [error, setError] = useState('');
  const [addPanel, setAddPanel] = useState<AddPanelRequest>({
    tab: 'templates',
    request: 0,
  });
  const [saveRecoveryAction, setSaveRecoveryAction] =
    useState<SaveRecoveryAction | null>(null);

  // Server-state: диаграмма, доступ, список диаграмм проекта, пресеты (TanStack Query).
  const data = useEditorData(diagramId);
  const {
    loadState,
    loadIssue,
    retryingLoad,
    retryLoad,
    diagramMeta,
    setDiagramMeta,
    title,
    setTitle,
    editable,
    access,
    project,
    workspaceId,
    presets,
    categories,
  } = data;

  // Канон доски и производные выбора + все действия над контентом.
  const board = useBoardActions(editable);
  const flowPlayback = useFlowPlayback(board.edges);
  const stopFlowPlayback = flowPlayback.stop;

  useEffect(() => {
    stopFlowPlayback();
  }, [diagramId, stopFlowPlayback]);

  const { showOnboarding, completeOnboarding } = useEditorOnboarding(
    editable && loadState === 'ready' && board.nodes.length === 0,
  );
  const {
    rfInstance,
    canvasViewportRef,
    addPatternAtViewportCenter,
    addBlockAtViewportCenter,
  } = useEditorViewport(board);

  const openAddPanel = useCallback((tab: AddPanelTab) => {
    setAddPanel((current) => ({ tab, request: current.request + 1 }));
  }, []);

  const handleBlockPresetCreated = (preset: BlockPreset) => {
    if (!workspaceId) return;
    queryClient.setQueryData<BlockPreset[]>(
      diagramsKeys.blockPresets(workspaceId),
      (current) => [...(current ?? []), preset],
    );
    addBlockAtViewportCenter(preset);
  };

  const { save, retrySave, saving, savedOnce, saveIssue } = useEditorSave({
    diagramId,
    diagramMeta,
    setDiagramMeta,
    title,
    setTitle,
    autosaveEnabled: editable && loadState === 'ready',
  });

  useEditorHotkeys(editable, {
    copy: board.copySelected,
    paste: board.pasteClipboard,
    duplicate: board.duplicateSelected,
    deleteSelected: board.deleteSelected,
    nudge: board.nudgeSelectedNodes,
    endNudge: board.endNudgeGesture,
  });

  // Защита от потери работы: beforeunload + блокировка внутренней навигации при dirty.
  const blocker = useUnsavedChangesGuard(editable);

  const dirty = useEditorStore((state) => state.dirty);
  const markDirty = useEditorStore((state) => state.markDirty);

  const presetsMap = useMemo(
    () => new Map(presets.map((preset) => [preset.id, preset])),
    [presets],
  );

  const selectedBlockNode =
    board.selectedNode?.type === 'diagramNode' ? board.selectedNode : undefined;
  const selectedPreset = presets.find(
    (preset) => preset.id === selectedBlockNode?.data.presetId,
  );

  const status = t(
    getEditorStatusKey({
      loadState,
      saving,
      editable,
      dirty,
      savedOnce,
    }),
  );

  if (loadState === 'error') {
    return (
      <EditorLoadError
        issue={loadIssue}
        retrying={retryingLoad}
        onRetry={retryLoad}
      />
    );
  }

  return (
    <main className="bg-background flex h-screen flex-col">
      <EditorHeader
        workspaceId={workspaceId}
        title={title}
        onTitleChange={(value) => {
          setTitle(value);
          markDirty();
        }}
        editable={editable}
        status={status}
        error={error}
        access={access}
        saving={saving}
        onSave={save}
        showProjectSettings={Boolean(project && canCreateProject(access.role))}
        onOpenProjectSettings={() => setIsProjectSettingsOpen(true)}
        canPublish={Boolean(editable && diagramMeta.id)}
        published={diagramMeta.publicationStatus === 'PUBLISHED'}
        onOpenPublish={() => setIsPublishOpen(true)}
      />

      {saveIssue ? (
        <SaveIssueBanner
          issue={saveIssue}
          saving={saving}
          onRetry={retrySave}
          onReload={() => setSaveRecoveryAction('reload')}
          onLeave={() => setSaveRecoveryAction('leave')}
        />
      ) : null}

      {saveRecoveryAction ? (
        <SaveRecoveryDialog
          action={saveRecoveryAction}
          workspaceId={workspaceId}
          onClose={() => setSaveRecoveryAction(null)}
        />
      ) : null}

      {diagramMeta.id ? (
        <PublishDialog
          diagramId={diagramMeta.id}
          publication={{
            publicationStatus: diagramMeta.publicationStatus ?? 'DRAFT',
            publicId: diagramMeta.publicId ?? null,
            publishedAt: diagramMeta.publishedAt ?? null,
            showTitle: diagramMeta.publicShowTitle ?? true,
            allowPanZoom: diagramMeta.publicAllowPanZoom ?? true,
            viewCount: diagramMeta.viewCount ?? 0,
            lastViewedAt: diagramMeta.lastViewedAt ?? null,
          }}
          open={isPublishOpen}
          onOpenChange={setIsPublishOpen}
          onPublicationChange={(publication) =>
            // Updater, а не замыкание: пока шёл запрос, автосохранение могло обновить updatedAt.
            setDiagramMeta((current) => applyPublication(current, publication))
          }
        />
      ) : null}

      {project ? (
        <ProjectSettingsDialog
          project={project}
          role={access.role}
          open={isProjectSettingsOpen}
          onOpenChange={setIsProjectSettingsOpen}
          onUpdated={(updated) => {
            // Имя проекта в шапке берётся из query-кэша — обновляем его напрямую.
            queryClient.setQueryData(diagramsKeys.project(updated.id), updated);
          }}
          onDeleted={() => {
            // Проект удалён на сервере — dirty снимается, guard не должен блокировать уход.
            useEditorStore.getState().markSaved();
            navigate('/');
          }}
        />
      ) : null}

      {workspaceId ? (
        <CreateBlockPresetDialog
          workspaceId={workspaceId}
          categories={categories}
          open={isCreateBlockPresetOpen}
          onOpenChange={setIsCreateBlockPresetOpen}
          onCreated={handleBlockPresetCreated}
        />
      ) : null}

      <UnsavedChangesDialog blocker={blocker} />

      <PresetsProvider value={presetsMap}>
        <CanvasRuntimeProvider
          actions={editorCanvasActions}
          editable={editable}
        >
          <div className="flex min-h-0 flex-1">
            <EditorSidebar
              data={data}
              board={board}
              playback={flowPlayback}
              addPanel={addPanel}
              showOnboarding={showOnboarding}
              onAddPattern={(pattern) => {
                completeOnboarding();
                addPatternAtViewportCenter(pattern);
              }}
              onAddBlock={(preset) => {
                completeOnboarding();
                addBlockAtViewportCenter(preset);
              }}
              onCreateBlockPreset={() => setIsCreateBlockPresetOpen(true)}
              onError={setError}
            />

            <EditorCanvas
              board={board}
              playback={flowPlayback}
              editable={editable}
              rfInstance={rfInstance}
              canvasViewportRef={canvasViewportRef}
              showOnboarding={showOnboarding}
              onCompleteOnboarding={completeOnboarding}
              onOpenAddPanel={openAddPanel}
            />

            <PropertiesPanel
              editable={editable && !board.selectedLayerLocked}
              totalSelected={board.totalSelected}
              isGroupSelection={board.isGroupSelection}
              canAlignSelection={board.canAlignSelection}
              canDistributeSelection={board.canDistributeSelection}
              canArrangeFlowSelection={board.canArrangeFlowSelection}
              selectedNode={board.selectedNode}
              selectedEdge={board.selectedEdge}
              selectedPreset={selectedPreset}
              onDeleteSelected={board.deleteSelected}
              onUpdateNode={board.updateSelectedNode}
              onUpdateNodeField={board.updateSelectedNodeField}
              onUpdateNodeGeometry={board.updateSelectedNodeGeometry}
              onUpdateTextNode={board.updateSelectedTextNode}
              onUpdateStickyNode={board.updateSelectedStickyNode}
              onUpdateFrameNode={board.updateSelectedFrameNode}
              onAlignSelected={board.alignSelectedNodes}
              onDistributeSelected={board.distributeSelectedNodes}
              onEqualizeSelected={board.equalizeSelectedNodeSizes}
              onArrangeSelectedFlow={board.arrangeSelectedFlow}
              onUpdateEdgeLabel={board.updateSelectedEdgeLabel}
              onPatchEdge={board.patchSelectedEdge}
              onPatchEdgeData={board.patchSelectedEdgeData}
              onSwapEdgeDirection={board.swapSelectedEdgeDirection}
              onSetEdgeAutoAttach={board.setSelectedEdgeAutoAttach}
              onBeginEdit={board.beginPropertyEdit}
              onEndEdit={board.endPropertyEdit}
            />
          </div>
        </CanvasRuntimeProvider>
      </PresetsProvider>
    </main>
  );
}
