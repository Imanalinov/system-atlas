// Подмодуль diagrams: Отвечает за единый экран диаграммы: композиция canvas, панелей и хуков редактора.
// Логика вынесена в hooks/ (данные, save, действия доски, хоткеи, guard) и components/.

import {
  ConnectionMode,
  type FinalConnectionState,
  type ReactFlowInstance,
} from '@xyflow/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { AtlasCanvas } from '@/shared/canvas/AtlasCanvas';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { useTheme } from '@/shared/ui/theme-provider';
import { ProjectSettingsDialog } from '@/modules/core/components/ProjectSettingsDialog';
import { canCreateProject } from '@/shared/types/roles';
import { diagramsKeys } from '@/directions/diagrams/core/api/queryKeys';
import { BlocksPalette } from '@/directions/diagrams/block-presets/components/BlocksPalette';
import { CreateBlockPresetDialog } from '@/directions/diagrams/block-presets/components/CreateBlockPresetDialog';
import {
  CanvasContextMenuOverlay,
  type CanvasContextMenu,
} from '@/directions/diagrams/editor/components/CanvasContextMenuOverlay';
import { DiagramNode } from '@/directions/diagrams/canvas/components/nodes/DiagramNode';
import { FrameNode } from '@/directions/diagrams/canvas/components/nodes/FrameNode';
import { DiagramsPanel } from '@/directions/diagrams/diagram-management/components/DiagramsPanel';
import {
  AddPanel,
  type AddPanelTab,
} from '@/directions/diagrams/editor/components/AddPanel';
import { EditorAside } from '@/directions/diagrams/editor/components/EditorAside';
import { EditorLoadError } from '@/directions/diagrams/editor/components/EditorLoadError';
import { EditorHeader } from '@/directions/diagrams/editor/components/EditorHeader';
import { FlowPanel } from '@/directions/diagrams/editor/components/FlowPanel';
import { FlowStepsPanel } from '@/directions/diagrams/editor/components/FlowStepsPanel';
import { LayersPanel } from '@/directions/diagrams/editor/components/LayersPanel';
import { LabeledEdge } from '@/directions/diagrams/canvas/components/edges/LabeledEdge';
import { PropertiesPanel } from '@/directions/diagrams/editor/components/PropertiesPanel';
import { PatternsPalette } from '@/directions/diagrams/patterns/components/PatternsPalette';
import { PublishDialog } from '@/directions/diagrams/publishing/components/PublishDialog';
import { SelectionBounds } from '@/directions/diagrams/canvas/components/SelectionBounds';
import { AlignmentGuides } from '@/directions/diagrams/canvas/components/AlignmentGuides';
import { SaveIssueBanner } from '@/directions/diagrams/editor/components/SaveIssueBanner';
import { ShapeNode } from '@/directions/diagrams/canvas/components/nodes/ShapeNode';
import { StickyNode } from '@/directions/diagrams/canvas/components/nodes/StickyNode';
import { TextNode } from '@/directions/diagrams/canvas/components/nodes/TextNode';
import { Toolbar } from '@/directions/diagrams/editor/components/Toolbar';
import { useBoardActions } from '@/directions/diagrams/editor/hooks/useBoardActions';
import { useEditorData } from '@/directions/diagrams/editor/hooks/useEditorData';
import { applyPublication } from '@/directions/diagrams/editor/lib/diagramMeta';
import { useEditorHotkeys } from '@/directions/diagrams/editor/hooks/useEditorHotkeys';
import { useFlowPlayback } from '@/directions/diagrams/editor/hooks/useFlowPlayback';
import { useEditorSave } from '@/directions/diagrams/editor/hooks/useEditorSave';
import { useUnsavedChangesGuard } from '@/directions/diagrams/editor/hooks/useUnsavedChangesGuard';
import { useNodeSnapping } from '@/directions/diagrams/editor/hooks/useNodeSnapping';
import { withEdgeMarkerColors } from '@/directions/diagrams/canvas/config/edgeColors';
import {
  DIAGRAM_CANVAS_LAYER_STYLE,
  EDGE_Z_INDEX,
  withEdgeLayers,
  withElementLayers,
} from '@/directions/diagrams/canvas/config/elementLayers';
import { CanvasRuntimeProvider } from '@/directions/diagrams/canvas/context/CanvasRuntimeProvider';
import { PresetsProvider } from '@/directions/diagrams/canvas/context/presetsContext';
import { editorCanvasActions } from '@/directions/diagrams/editor/model/editorCanvasActions';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import { isInputLikeTarget } from '@/directions/diagrams/editor/lib/dom';
import { getBlockPositionNearViewportCenter } from '@/directions/diagrams/editor/lib/blockPlacement';
import {
  DEFAULT_MARKER_END,
  kindToMarker,
} from '@/directions/diagrams/core/model/edgeMarkers';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';

const nodeTypes = {
  diagramNode: DiagramNode,
  textNode: TextNode,
  stickyNode: StickyNode,
  shapeNode: ShapeNode,
  frameNode: FrameNode,
};
const edgeTypes = { labeled: LabeledEdge };
const SNAP_GRID: [number, number] = [16, 16];
const EDITOR_ONBOARDING_KEY = 'diagrams:editor:onboarding-complete';

const getClientPoint = (event: MouseEvent | TouchEvent) => {
  if ('changedTouches' in event) {
    const touch = event.changedTouches[0];
    return touch ? { x: touch.clientX, y: touch.clientY } : null;
  }

  return { x: event.clientX, y: event.clientY };
};

const getNodeIdAtClientPoint = (
  point: { x: number; y: number },
  sourceNodeId: string,
) => {
  const element = document.elementFromPoint(point.x, point.y);
  const nodeElement = element?.closest<HTMLElement>('.react-flow__node');
  const nodeId = nodeElement?.dataset.id;
  return nodeId && nodeId !== sourceNodeId ? nodeId : null;
};

export function EditorPage() {
  const { t } = useTranslation('diagrams');
  const { diagramId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Инстанс React Flow для перевода экранных координат клика в координаты полотна (click-to-place).
  const rfInstance = useRef<ReactFlowInstance<
    CanvasFlowNode,
    CanvasFlowEdge
  > | null>(null);
  const canvasViewportRef = useRef<HTMLDivElement>(null);
  // Уже вызвали blocker.proceed() — не дать закрытию диалога вызвать ещё и reset().
  const blockerProceededRef = useRef(false);
  // Реконнект конца существующей связи: onConnectEnd не должен создавать новую связь.
  const reconnectingRef = useRef(false);
  // Конкретный переносимый конец нужен render-слою, чтобы скрыть его в исходной точке.
  const [reconnectingEdge, setReconnectingEdge] = useState<{
    edgeId: string;
    handleType: 'source' | 'target';
    nodeId: string;
    handleId: string | null;
  } | null>(null);
  const [isProjectSettingsOpen, setIsProjectSettingsOpen] = useState(false);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isCreateBlockPresetOpen, setIsCreateBlockPresetOpen] = useState(false);
  const [canvasContextMenu, setCanvasContextMenu] =
    useState<CanvasContextMenu | null>(null);
  const [error, setError] = useState('');
  const [onboardingComplete, setOnboardingComplete] = useState(
    () => localStorage.getItem(EDITOR_ONBOARDING_KEY) === '1',
  );
  const [preferredAddTab, setPreferredAddTab] =
    useState<AddPanelTab>('templates');
  const [addPanelRequest, setAddPanelRequest] = useState(0);
  const [saveRecoveryAction, setSaveRecoveryAction] = useState<
    'reload' | 'leave' | null
  >(null);

  // Server-state: диаграмма, доступ, список диаграмм проекта, пресеты (TanStack Query).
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
    projectDiagrams,
    presets,
    categories,
    patterns,
    patternsLoaded,
    patternsError,
    retryPatterns,
    presetsLoaded,
    presetsError,
    retryPresets,
  } = useEditorData(diagramId);

  // Канон доски и производные выбора + все действия над контентом.
  const board = useBoardActions(editable);
  const flowPlayback = useFlowPlayback(board.edges);
  const stopFlowPlayback = flowPlayback.stop;

  useEffect(() => {
    stopFlowPlayback();
  }, [diagramId, stopFlowPlayback]);

  const completeOnboarding = useCallback(() => {
    localStorage.setItem(EDITOR_ONBOARDING_KEY, '1');
    setOnboardingComplete(true);
  }, []);

  const openAddPanel = useCallback((tab: AddPanelTab) => {
    setPreferredAddTab(tab);
    setAddPanelRequest((request) => request + 1);
  }, []);

  const showOnboarding =
    editable &&
    loadState === 'ready' &&
    board.nodes.length === 0 &&
    !onboardingComplete;

  const getViewportCenter = () => {
    const instance = rfInstance.current;
    const canvas = canvasViewportRef.current;
    if (!instance || !canvas) return;
    const bounds = canvas.getBoundingClientRect();
    return instance.screenToFlowPosition({
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
    });
  };

  const addPatternAtViewportCenter = (pattern: (typeof patterns)[number]) => {
    const center = getViewportCenter();
    if (!center) return;
    board.addPattern(pattern, center);
  };

  const addBlockAtViewportCenter = (preset: (typeof presets)[number]) => {
    const instance = rfInstance.current;
    const center = getViewportCenter();
    if (!instance || !center) return;
    const position = getBlockPositionNearViewportCenter(
      center,
      board.nodes,
      instance.getZoom(),
    );
    board.addBlock(preset, position);
  };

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
  const tool = useEditorStore((state) => state.tool);
  const setTool = useEditorStore((state) => state.setTool);
  const storeOnNodesChange = useEditorStore((state) => state.onNodesChange);
  const onEdgesChange = useEditorStore((state) => state.onEdgesChange);
  const { guides, onNodesChange } = useNodeSnapping(
    storeOnNodesChange,
    editable && tool === 'select',
  );

  const presetsMap = useMemo(
    () => new Map(presets.map((preset) => [preset.id, preset])),
    [presets],
  );

  // Производный слой рендера: канон хранит токен цвета, маркерам React Flow нужен
  // конкретный цвет текущей темы — подкрашиваем связи перед передачей в canvas.
  const { resolvedTheme } = useTheme();
  const activePlaybackEdge = flowPlayback.activeEdgeId
    ? board.edges.find((edge) => edge.id === flowPlayback.activeEdgeId)
    : undefined;
  const activePlaybackSourceId = activePlaybackEdge?.source;
  const activePlaybackTargetId = activePlaybackEdge?.target;
  const branchChoiceEdgeIds = useMemo(
    () =>
      new Set(
        flowPlayback.branchChoices.map((branch) => branch.targetEdgeId),
      ),
    [flowPlayback.branchChoices],
  );
  const playbackFocusNodeIds = useMemo(() => {
    const nodeIds = new Set<string>();
    if (activePlaybackSourceId) nodeIds.add(activePlaybackSourceId);
    if (activePlaybackTargetId) nodeIds.add(activePlaybackTargetId);
    board.edges.forEach((edge) => {
      if (branchChoiceEdgeIds.has(edge.id)) {
        nodeIds.add(edge.source);
        nodeIds.add(edge.target);
      }
    });
    return nodeIds;
  }, [
    activePlaybackSourceId,
    activePlaybackTargetId,
    board.edges,
    branchChoiceEdgeIds,
  ]);
  const activePlaybackNodeIds = useMemo(
    () => playbackFocusNodeIds,
    [playbackFocusNodeIds],
  );

  useEffect(() => {
    const instance = rfInstance.current;
    if (!instance || !activePlaybackSourceId || !activePlaybackTargetId) {
      return;
    }

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    void instance.fitView({
      nodes: Array.from(playbackFocusNodeIds, (id) => ({ id })),
      padding: 0.35,
      maxZoom: 1.4,
      duration: reduceMotion ? 0 : 500,
    });
  }, [
    flowPlayback.activeEdgeId,
    activePlaybackSourceId,
    activePlaybackTargetId,
    playbackFocusNodeIds,
  ]);

  const themedEdges = useMemo<CanvasFlowEdge[]>(
    () =>
      withEdgeLayers(
        board.edges.map((edge) => {
          const playbackState = activePlaybackEdge
            ? edge.id === activePlaybackEdge.id
              ? 'active'
              : branchChoiceEdgeIds.has(edge.id)
                ? 'candidate'
              : 'dimmed'
            : undefined;
          return withEdgeMarkerColors(
            {
              ...edge,
              selected: activePlaybackEdge ? false : edge.selected,
              className: [
                edge.className,
                reconnectingEdge?.edgeId === edge.id
                  ? `atlas-edge-reconnecting-${reconnectingEdge.handleType}`
                  : undefined,
                playbackState
                  ? `atlas-flow-edge-${playbackState}`
                  : undefined,
              ]
                .filter(Boolean)
                .join(' '),
              data: {
                ...edge.data,
                playbackState,
              },
            },
            resolvedTheme,
          );
        }),
        board.nodes,
      ),
    [
      activePlaybackEdge,
      board.edges,
      board.nodes,
      branchChoiceEdgeIds,
      reconnectingEdge,
      resolvedTheme,
    ],
  );
  const layeredNodes = useMemo(
    () =>
      withElementLayers(
        board.nodes.map((node) => ({
          ...node,
          selected: activePlaybackEdge ? false : node.selected,
          className: [
            node.className,
            reconnectingEdge?.nodeId === node.id
              ? `atlas-node-reconnecting-${reconnectingEdge.handleId ?? 'all'}`
              : undefined,
            activePlaybackEdge
              ? activePlaybackNodeIds.has(node.id)
                ? 'atlas-flow-node-active'
                : 'atlas-flow-node-dimmed'
              : undefined,
          ]
            .filter(Boolean)
            .join(' '),
        })),
      ),
    [
      activePlaybackEdge,
      activePlaybackNodeIds,
      board.nodes,
      reconnectingEdge,
    ],
  );

  const selectedBlockNode =
    board.selectedNode?.type === 'diagramNode' ? board.selectedNode : undefined;
  const selectedPreset = presets.find(
    (preset) => preset.id === selectedBlockNode?.data.presetId,
  );
  const hasFlowSteps = board.edges.some(
    (edge) => typeof edge.data?.flowOrder === 'number',
  );

  const contextMenuNode = useMemo(
    () =>
      canvasContextMenu?.kind === 'node'
        ? board.nodes.find((node) => node.id === canvasContextMenu.nodeId)
        : undefined,
    [canvasContextMenu, board.nodes],
  );

  const contextMenuEdge = useMemo(
    () =>
      canvasContextMenu?.kind === 'edge'
        ? board.edges.find((edge) => edge.id === canvasContextMenu.edgeId)
        : undefined,
    [canvasContextMenu, board.edges],
  );

  // Статус в шапке выводится из состояния, а не через императивный setStatus.
  const status =
    loadState === 'loading'
      ? t('editor.statusLoading')
      : saving
        ? t('editor.statusSaving')
        : !editable
          ? t('editor.readOnly')
          : dirty
            ? t('editor.statusUnsaved')
            : savedOnce
              ? t('editor.statusSaved')
              : loadState === 'blank'
                ? t('editor.statusBlank')
                : t('editor.statusReady');

  // Дроп протяжки на тело блока (мимо хэндлов): создаём связь на ближайшую сторону.
  // Штатный дроп на хэндл (isValid) обрабатывает onConnect. Реконнект пропускаем:
  // onConnectEnd в React Flow срабатывает и для него (до onReconnectEnd).
  const handleConnectEnd = (
    event: MouseEvent | TouchEvent,
    connectionState: FinalConnectionState,
  ) => {
    if (!editable || reconnectingRef.current || connectionState.isValid) return;
    const fromNodeId = connectionState.fromNode?.id;
    const instance = rfInstance.current;
    const clientPoint = getClientPoint(event);
    if (!fromNodeId || !clientPoint || !instance) return;

    const targetNodeId = getNodeIdAtClientPoint(clientPoint, fromNodeId);
    if (!targetNodeId) return;

    const dropPoint = instance.screenToFlowPosition(clientPoint);
    board.connectNodesAt(
      fromNodeId,
      connectionState.fromHandle?.id ?? null,
      targetNodeId,
      dropPoint,
    );
  };

  const handlePaneClick = (event: ReactMouseEvent) => {
    setCanvasContextMenu(null);
    if (
      !editable ||
      (tool !== 'text' && tool !== 'sticky' && tool !== 'frame')
    )
      return;
    const instance = rfInstance.current;
    if (!instance) return;

    const position = instance.screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    });
    board.placeNodeAt(tool, position);
    setTool('select');
  };

  const openNodeContextMenu = (
    event: ReactMouseEvent,
    node: CanvasFlowNode,
  ) => {
    if (!editable) return;
    if (isInputLikeTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();

    if (!board.selectedNodeIds.includes(node.id)) {
      board.selectOnlyNode(node.id);
    }
    setCanvasContextMenu({
      kind: 'node',
      nodeId: node.id,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const openEdgeContextMenu = (
    event: ReactMouseEvent,
    edge: CanvasFlowEdge,
  ) => {
    if (!editable) return;
    event.preventDefault();
    event.stopPropagation();

    if (!board.selectedEdgeIds.includes(edge.id)) {
      board.selectOnlyEdge(edge.id);
    }
    setCanvasContextMenu({
      kind: 'edge',
      edgeId: edge.id,
      x: event.clientX,
      y: event.clientY,
    });
  };

  // Delete из меню: элемент в текущем выборе — удаляем весь выбор, иначе только его.
  const deleteContextTarget = () => {
    if (!canvasContextMenu) return;

    if (
      (canvasContextMenu.kind === 'node' &&
        board.selectedNodeIds.includes(canvasContextMenu.nodeId)) ||
      (canvasContextMenu.kind === 'edge' &&
        board.selectedEdgeIds.includes(canvasContextMenu.edgeId))
    ) {
      board.deleteSelected();
    } else if (canvasContextMenu.kind === 'node') {
      board.deleteNodeById(canvasContextMenu.nodeId);
    } else {
      board.deleteEdgeById(canvasContextMenu.edgeId);
    }
    setCanvasContextMenu(null);
  };

  // Инструмент задаёт навигацию канвы: hand — pan везде и выбор/перетаскивание выключены;
  // select — дефолтное поведение (рамка выделения + drag нод по роли). См. backlog #18, шаг 2.
  const toolCanvasProps =
    tool === 'hand'
      ? {
          panOnDrag: true,
          selectionOnDrag: false,
          nodesDraggable: false,
          elementsSelectable: false,
          className: 'cursor-grab active:cursor-grabbing',
        }
      : tool === 'text' || tool === 'sticky' || tool === 'frame'
        ? {
            // Режим расстановки: клик по холсту создаёт элемент (handlePaneClick).
            selectionOnDrag: false,
            nodesDraggable: false,
            className: tool === 'text' ? 'cursor-text' : 'cursor-copy',
          }
        : {
            nodesDraggable: editable,
          };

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
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setSaveRecoveryAction(null)}
          title={
            saveRecoveryAction === 'reload'
              ? t('editor.reloadConfirmTitle')
              : t('editor.leaveAfterAccessLossTitle')
          }
          description={t('editor.recoveryLosesChanges')}
          confirmLabel={
            saveRecoveryAction === 'reload'
              ? t('editor.reloadDiagram')
              : t('editor.backToProjects')
          }
          destructive
          onConfirm={async () => {
            useEditorStore.getState().markSaved();
            if (saveRecoveryAction === 'reload') {
              window.location.reload();
              return;
            }
            navigate(
              workspaceId ? `/main/workspaces/${workspaceId}/projects` : '/',
            );
          }}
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

      {/* Подтверждение ухода с несохранёнными изменениями (внутренняя навигация). */}
      {blocker.state === 'blocked' ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (open) return;
            // Закрытие после proceed() — не сбрасывать: навигация уже идёт.
            if (blockerProceededRef.current) {
              blockerProceededRef.current = false;
              return;
            }
            blocker.reset?.();
          }}
          title={t('editor.unsavedTitle')}
          description={t('editor.unsavedDescription')}
          confirmLabel={t('editor.unsavedLeave')}
          destructive
          onConfirm={async () => {
            blockerProceededRef.current = true;
            blocker.proceed?.();
          }}
        />
      ) : null}

      <PresetsProvider value={presetsMap}>
        <CanvasRuntimeProvider
          actions={editorCanvasActions}
          editable={editable}
        >
          <div className="flex min-h-0 flex-1">
            <EditorAside
              preferredPanel={
                showOnboarding || addPanelRequest > 0 ? 'add' : undefined
              }
              preferredPanelRequest={addPanelRequest}
              panels={{
                add: editable ? (
                  <AddPanel
                    preferredTab={preferredAddTab}
                    preferredTabRequest={addPanelRequest}
                    templates={
                      <PatternsPalette
                        patterns={patterns}
                        loaded={patternsLoaded}
                        loadError={patternsError}
                        onRetry={retryPatterns}
                        onAddPattern={(pattern) => {
                          completeOnboarding();
                          addPatternAtViewportCenter(pattern);
                        }}
                      />
                    }
                    blocks={
                      <BlocksPalette
                        workspaceId={workspaceId}
                        presets={presets}
                        categories={categories}
                        loaded={presetsLoaded}
                        loadError={presetsError}
                        onRetryPresets={retryPresets}
                        onAddBlock={(preset) => {
                          completeOnboarding();
                          addBlockAtViewportCenter(preset);
                        }}
                        onCreateBlockPreset={() =>
                          setIsCreateBlockPresetOpen(true)
                        }
                        onError={setError}
                      />
                    }
                  />
                ) : undefined,
                diagrams: diagramMeta.projectId ? (
                  <DiagramsPanel
                    projectId={diagramMeta.projectId}
                    currentDiagramId={diagramMeta.id}
                    editable={editable}
                    diagrams={projectDiagrams}
                    onCurrentRenamed={(renamed) => {
                      setTitle(renamed.name);
                      // Rename обновил updatedAt на сервере — обновляем optimistic-lock мету.
                      if (renamed.updatedAt) {
                        setDiagramMeta((current) => ({
                          ...current,
                          updatedAt: renamed.updatedAt,
                        }));
                      }
                    }}
                    onError={setError}
                  />
                ) : undefined,
                layers: (
                  <LayersPanel
                    nodes={board.nodes}
                    edges={board.edges}
                    selectedNodeIds={board.selectedNodeIds}
                    selectedEdgeIds={board.selectedEdgeIds}
                    editable={editable}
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
                    editable={editable}
                    nodes={board.nodes}
                    edges={board.edges}
                    selectedEdgeId={board.selectedEdgeId}
                    activePlaybackEdgeId={flowPlayback.activeEdgeId}
                    onSelectStep={(edgeId) => {
                      if (editable) {
                        board.selectFlowEdge(edgeId);
                      }
                      flowPlayback.selectStep(edgeId);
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

            <div
              ref={canvasViewportRef}
              className="relative flex min-w-0 flex-1"
            >
              <AtlasCanvas
                style={DIAGRAM_CANVAS_LAYER_STYLE}
                nodes={layeredNodes}
                edges={themedEdges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={board.onConnect}
                onConnectEnd={handleConnectEnd}
                onReconnect={editable ? board.onReconnect : undefined}
                onReconnectStart={(_event, edge, handleType) => {
                  reconnectingRef.current = true;
                  setReconnectingEdge({
                    edgeId: edge.id,
                    handleType,
                    nodeId:
                      handleType === 'source' ? edge.source : edge.target,
                    handleId:
                      handleType === 'source'
                        ? (edge.sourceHandle ?? null)
                        : (edge.targetHandle ?? null),
                  });
                }}
                onReconnectEnd={() => {
                  reconnectingRef.current = false;
                  setReconnectingEdge(null);
                }}
                edgesReconnectable={editable}
                // XYFlow сдвигает updater от endpoint на reconnectRadius. Нулевое значение
                // оставляет центр на точке линии, а видимый hit-area задаётся CSS через r.
                reconnectRadius={0}
                connectionRadius={40}
                onSelectionChange={board.onSelectionChange}
                onNodeContextMenu={openNodeContextMenu}
                onNodeDragStop={(_event, node) =>
                  board.reparentNodeAfterDrag(node.id)
                }
                onEdgeContextMenu={openEdgeContextMenu}
                onInit={(instance) => {
                  rfInstance.current = instance;
                }}
                onPaneClick={handlePaneClick}
                connectionMode={ConnectionMode.Loose}
                nodesConnectable={editable}
                snapToGrid={editable}
                snapGrid={SNAP_GRID}
                backgroundGap={SNAP_GRID[0]}
                fitView
                fitViewOptions={{ padding: 0.18 }}
                defaultEdgeOptions={{
                  type: 'labeled',
                  markerEnd: kindToMarker(DEFAULT_MARKER_END),
                  zIndex: EDGE_Z_INDEX,
                }}
                {...toolCanvasProps}
              >
                <AlignmentGuides guides={guides} />
                <SelectionBounds
                  nodeIds={
                    activePlaybackEdge ? [] : board.selectedNodeIds
                  }
                />
              </AtlasCanvas>
              {hasFlowSteps ? (
                <FlowPanel
                  edges={board.edges}
                  playbackStatus={flowPlayback.status}
                  activePlaybackEdgeId={flowPlayback.activeEdgeId}
                  onTogglePlayback={flowPlayback.toggle}
                  onStopPlayback={stopFlowPlayback}
                  onPreviousPlaybackStep={flowPlayback.previous}
                  onNextPlaybackStep={flowPlayback.next}
                  onChoosePlaybackBranch={flowPlayback.chooseBranch}
                />
              ) : null}
              {showOnboarding ? (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
                  <div className="bg-background/95 pointer-events-auto grid max-w-sm justify-items-center gap-3 rounded-lg border p-5 text-center shadow-lg backdrop-blur">
                    <div className="grid gap-1">
                      <strong className="font-medium">
                        {t('editor.onboardingTitle')}
                      </strong>
                      <p className="text-muted-foreground text-sm">
                        {t('editor.onboardingCanvasDescription')}
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openAddPanel('templates')}
                      >
                        {t('editor.useTemplate')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openAddPanel('blocks')}
                      >
                        {t('editor.addFirstBlock')}
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={completeOnboarding}
                    >
                      {t('editor.startBlank')}
                    </Button>
                  </div>
                </div>
              ) : null}
              {editable ? <Toolbar tool={tool} onToolChange={setTool} /> : null}
              {editable && canvasContextMenu ? (
                <CanvasContextMenuOverlay
                  menu={canvasContextMenu}
                  node={contextMenuNode}
                  edge={contextMenuEdge}
                  onDuplicateNode={(nodeId) => {
                    if (
                      board.selectedNodeIds.includes(nodeId) &&
                      (board.selectedNodeIds.length > 1 ||
                        board.nodes.find((node) => node.id === nodeId)?.type ===
                          'frameNode')
                    ) {
                      board.duplicateSelected();
                    } else {
                      board.duplicateNode(nodeId);
                    }
                    setCanvasContextMenu(null);
                  }}
                  onSwapEdgeDirection={(edgeId) => {
                    board.swapEdgeDirection(edgeId);
                    setCanvasContextMenu(null);
                  }}
                  onDelete={deleteContextTarget}
                  onClose={() => setCanvasContextMenu(null)}
                />
              ) : null}
            </div>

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
