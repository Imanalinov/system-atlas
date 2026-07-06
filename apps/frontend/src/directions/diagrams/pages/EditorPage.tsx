// Отвечает за единый экран диаграммы: canvas, блоки и свойства; read-only режим по роли workspace.

import {
  addEdge,
  ConnectionMode,
  MarkerType,
  reconnectEdge,
  type Connection,
  type Edge,
  type OnSelectionChangeParams,
  type ReactFlowInstance,
} from '@xyflow/react';
import {
  ArrowLeftRight,
  Copy,
  FilePlus2,
  FileText,
  Files,
  Hexagon,
  ListOrdered,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Redo2,
  Save,
  Search,
  Settings,
  Shapes,
  Star,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { AtlasCanvas } from '@/shared/canvas/AtlasCanvas';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/shared/ui/context-menu';
import { RenameDialog } from '@/shared/ui/RenameDialog';
import { cn } from '@/shared/lib/utils';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { ThemeToggle } from '@/shared/ui/theme-toggle';
import { mainApi } from '@/modules/core/api';
import { ProjectSettingsDialog } from '@/modules/core/components/ProjectSettingsDialog';
import type { DiagramSummary, Project } from '@/modules/core/types';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateDiagram, canCreateProject, type WorkspaceRole } from '@/shared/types/roles';
import { getDiagram, saveDiagram } from '../api/diagrams';
import {
  addBlockPresetFavorite,
  getBlockPresetCategories,
  getBlockPresets,
  removeBlockPresetFavorite,
} from '../api/blockPresets';
import { captureDiagramPreview } from '../utils/diagramSnapshot';
import { createBlankDiagram } from '../data/blankDiagram';
import { BlockFieldsForm } from '../components/BlockFieldsForm';
import { DiagramNode } from '../components/DiagramNode';
import { LabeledEdge } from '../components/LabeledEdge';
import { FlowPanel } from '../components/FlowPanel';
import { SelectionBounds } from '../components/SelectionBounds';
import { ShapeNode } from '../components/ShapeNode';
import { StickyNode, STICKY_DEFAULT_SIZE } from '../components/StickyNode';
import { TextNode, DEFAULT_TEXT_FONT_SIZE } from '../components/TextNode';
import {
  DEFAULT_STICKY_COLOR,
  STICKY_COLORS,
  STICKY_COLOR_KEYS,
} from '../presets/stickyColors';
import { Toolbar } from '../components/Toolbar';
import {
  DEFAULT_SOURCE_SIDE,
  DEFAULT_TARGET_SIDE,
  EDGE_MARKER_KINDS,
  kindToMarker,
  markerToKind,
  type EdgeMarkerKind,
} from '../utils/edgeMarkers';
import { resolveBlockIcon } from '../presets/icons';
import { useEditorStore } from '../store/editorStore';
import { PresetsProvider } from '../presets/presetsContext';
import { EditableProvider } from '../presets/editableContext';
import type { BlockPreset, BlockPresetCategory } from '../types/presets';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
  CanvasFlowNode,
  CanvasNodeData,
  CanvasStickyData,
  CanvasTextData,
  EditorDiagram,
  TextAlign,
} from '../types/editor';

const nodeTypes = {
  diagramNode: DiagramNode,
  textNode: TextNode,
  stickyNode: StickyNode,
  shapeNode: ShapeNode,
};
const edgeTypes = { labeled: LabeledEdge };

type DiagramMeta = Pick<EditorDiagram, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>;

type AccessMeta = {
  workspaceName?: string;
  projectName?: string;
  role?: WorkspaceRole;
};

// Активная секция левого aside редактора: список диаграмм или палитра блоков.
type EditorPanel = 'diagrams' | 'blocks' | 'flow';

type CanvasContextMenu =
  | {
      kind: 'node';
      nodeId: string;
      x: number;
      y: number;
    }
  | {
      kind: 'edge';
      edgeId: string;
      x: number;
      y: number;
    };

const ASIDE_PANEL_KEY = 'editor:aside:panel';
const ASIDE_COLLAPSED_KEY = 'editor:aside:collapsed';

// Читает сохранённую активную секцию rail-панели (между сессиями).
const readStoredPanel = (): EditorPanel => {
  const value = localStorage.getItem(ASIDE_PANEL_KEY);
  return value === 'blocks' || value === 'flow' ? value : 'diagrams';
};

const readStoredCollapsed = (): boolean =>
  localStorage.getItem(ASIDE_COLLAPSED_KEY) === '1';

const isInputLikeTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export function EditorPage() {
  const { t } = useTranslation(['diagrams', 'common']);
  const { diagramId } = useParams();
  const navigate = useNavigate();
  // Инстанс React Flow для перевода экранных координат клика в координаты полотна (click-to-place).
  const rfInstance = useRef<ReactFlowInstance<CanvasFlowNode, CanvasFlowEdge> | null>(null);
  const propertyEditSnapshotRef = useRef<string | null>(null);
  const [diagramMeta, setDiagramMeta] = useState<DiagramMeta>({});
  const [access, setAccess] = useState<AccessMeta>({});
  const [project, setProject] = useState<Project | null>(null);
  // Список диаграмм текущего проекта для панели Diagrams (переключение и создание).
  const [projectDiagrams, setProjectDiagrams] = useState<DiagramSummary[]>([]);
  const [isProjectSettingsOpen, setIsProjectSettingsOpen] = useState(false);
  // Контекст-меню по диаграмме в панели Diagrams: переименование и удаление.
  const [renameDiagram, setRenameDiagram] = useState<DiagramSummary | null>(null);
  const [deleteDiagram, setDeleteDiagram] = useState<DiagramSummary | null>(null);
  // Rail-панель: активная секция aside и его свёрнутость (сохраняются между сессиями).
  const [activePanel, setActivePanel] = useState<EditorPanel>(readStoredPanel);
  const [asideCollapsed, setAsideCollapsed] = useState<boolean>(readStoredCollapsed);
  const [presets, setPresets] = useState<BlockPreset[]>([]);
  const [categories, setCategories] = useState<BlockPresetCategory[]>([]);
  const [paletteSearch, setPaletteSearch] = useState('');
  const [presetsLoaded, setPresetsLoaded] = useState(false);
  const [presetsError, setPresetsError] = useState('');
  const [canvasContextMenu, setCanvasContextMenu] = useState<CanvasContextMenu | null>(null);
  const [editable, setEditable] = useState(true);
  const [title, setTitle] = useState(() => t('editor.untitled'));
  // Канонический state доски (ноды/связи/выбор) живёт в editor-store; RF — слой рендера (#18).
  const nodes = useEditorStore((state) => state.nodes);
  const edges = useEditorStore((state) => state.edges);
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const onNodesChange = useEditorStore((state) => state.onNodesChange);
  const onEdgesChange = useEditorStore((state) => state.onEdgesChange);
  const selectedNodeIds = useEditorStore((state) => state.selectedNodeIds);
  const selectedEdgeIds = useEditorStore((state) => state.selectedEdgeIds);
  const setSelection = useEditorStore((state) => state.setSelection);
  const clearSelection = useEditorStore((state) => state.clearSelection);
  const tool = useEditorStore((state) => state.tool);
  const setTool = useEditorStore((state) => state.setTool);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);
  const replaceBoard = useEditorStore((state) => state.replaceBoard);
  const resetBoard = useEditorStore((state) => state.resetBoard);
  const [status, setStatus] = useState(() => t('editor.statusReady'));
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function load() {
      // Сбрасываем доску перед загрузкой, чтобы не мелькало состояние прежней диаграммы.
      resetBoard();
      setStatus(t('editor.statusLoading'));
      try {
        const diagram = diagramId ? await getDiagram(diagramId) : createBlankDiagram();
        if (!mounted) return;

        // Роль определяет, доступно ли редактирование (VIEWER — read-only).
        let canEdit = true;
        let accessMeta: AccessMeta = {};
        if (diagram.projectId) {
          try {
            const project = await mainApi.getProject(diagram.projectId);
            const workspace = await mainApi.getWorkspace(project.workspaceId);
            if (!mounted) return;
            canEdit = canCreateDiagram(workspace.role);
            accessMeta = {
              workspaceName: workspace.name,
              projectName: project.name,
              role: workspace.role,
            };
            setProject(project);

            // Список диаграмм проекта для панели Diagrams (не критичен для отрисовки схемы).
            try {
              const list = await mainApi.getDiagrams(project.id);
              if (mounted) setProjectDiagrams(list);
            } catch {
              // Игнорируем: панель просто покажет текущую диаграмму.
            }

            // Пресеты блоков (системные + workspace) и сегменты для палитры и рендера нод.
            try {
              const [workspacePresets, workspaceCategories] = await Promise.all([
                getBlockPresets(workspace.id),
                getBlockPresetCategories(workspace.id),
              ]);
              if (mounted) {
                setPresets(workspacePresets);
                setCategories(workspaceCategories);
              }
            } catch (caught) {
              if (mounted) setPresetsError(getFriendlyErrorMessage(caught));
            }
          } catch {
            // Метаданные доступа не критичны для отображения диаграммы.
          }
        }

        setDiagramMeta({
          id: diagram.id,
          projectId: diagram.projectId,
          createdAt: diagram.createdAt,
          updatedAt: diagram.updatedAt,
        });
        setAccess(accessMeta);
        setEditable(canEdit);
        setTitle(diagram.title);
        replaceBoard(
          diagram.nodes,
          diagram.edges.map((edge) => ({ ...edge, data: { ...edge.data, editable: canEdit } })),
        );
        setPresetsLoaded(true);
        setStatus(canEdit ? t('editor.statusReady') : t('editor.readOnly'));
      } catch {
        const fallback = createBlankDiagram();
        if (!mounted) return;
        setEditable(true);
        setTitle(fallback.title);
        replaceBoard(fallback.nodes, fallback.edges);
        setPresetsLoaded(true);
        setStatus(t('editor.statusBlank'));
      }
    }

    load();
    return () => {
      mounted = false;
    };
    // t намеренно не в зависимостях: статусы — разовые, перезагружать диаграмму при смене языка не нужно.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diagramId, replaceBoard, resetBoard]);

  // Properties-панель показывает один элемент; группа (>1) даёт bbox и групповые действия.
  const totalSelected = selectedNodeIds.length + selectedEdgeIds.length;
  const isGroupSelection = totalSelected > 1;
  const selectedNodeId =
    totalSelected === 1 && selectedNodeIds.length === 1 ? selectedNodeIds[0] : null;
  const selectedEdgeId =
    totalSelected === 1 && selectedEdgeIds.length === 1 ? selectedEdgeIds[0] : null;

  const selectedNode = useMemo(
    () => (selectedNodeId ? nodes.find((node) => node.id === selectedNodeId) : undefined),
    [nodes, selectedNodeId],
  );

  // Узкие проекции выбранной ноды по типу: Properties рисует свою панель под каждый тип.
  const selectedBlockNode = selectedNode?.type === 'diagramNode' ? selectedNode : undefined;
  const selectedTextNode = selectedNode?.type === 'textNode' ? selectedNode : undefined;
  const selectedStickyNode = selectedNode?.type === 'stickyNode' ? selectedNode : undefined;

  const selectedEdge = useMemo(
    () => (selectedEdgeId ? edges.find((edge) => edge.id === selectedEdgeId) : undefined),
    [edges, selectedEdgeId],
  );

  const contextMenuNode = useMemo(
    () =>
      canvasContextMenu?.kind === 'node'
        ? nodes.find((node) => node.id === canvasContextMenu.nodeId)
        : undefined,
    [canvasContextMenu, nodes],
  );

  const contextMenuEdge = useMemo(
    () =>
      canvasContextMenu?.kind === 'edge'
        ? edges.find((edge) => edge.id === canvasContextMenu.edgeId)
        : undefined,
    [canvasContextMenu, edges],
  );

  const selectedPreset = presets.find(
    (preset) => preset.id === selectedBlockNode?.data.presetId,
  );

  const diagram: EditorDiagram = useMemo(
    () => ({
      ...diagramMeta,
      title,
      nodes,
      edges,
    }),
    [diagramMeta, edges, nodes, title],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      takeSnapshot();
      setEdges((current) =>
        addEdge<CanvasFlowEdge>(
          {
            ...connection,
            // Стабильный UUID: backend сохраняет id связи как есть (без ремапа).
            id: crypto.randomUUID(),
            type: 'labeled',
            data: { label: t('editor.defaultEdgeLabel'), labelPosition: 0.5, editable: true },
            markerEnd: { type: MarkerType.ArrowClosed },
          },
          current,
        ),
      );
    },
    [setEdges, takeSnapshot, t],
  );

  // Реконнект: перетаскивание конца связи на другой хэндл/сторону/ноду без удаления связи.
  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) => {
      takeSnapshot();
      setEdges((current) =>
        reconnectEdge(oldEdge as CanvasFlowEdge, newConnection, current),
      );
    },
    [setEdges, takeSnapshot],
  );

  const onSelectionChange = useCallback(
    ({ nodes, edges }: OnSelectionChangeParams) => {
      setSelection(
        nodes.map((node) => node.id),
        edges.map((edge) => edge.id),
      );
    },
    [setSelection],
  );

  const presetsMap = useMemo(
    () => new Map(presets.map((preset) => [preset.id, preset])),
    [presets],
  );

  // Палитра сгруппирована по сегментам (+ «Other» без сегмента), отфильтрована поиском по названию.
  const paletteGroups = useMemo(() => {
    const query = paletteSearch.trim().toLowerCase();
    const matches = (preset: BlockPreset) =>
      !query || preset.name.toLowerCase().includes(query);

    const groups = categories.map((category) => ({
      id: category.id,
      name: category.name,
      presets: presets.filter(
        (preset) => preset.categoryId === category.id && matches(preset),
      ),
    }));

    const uncategorized = presets.filter((preset) => !preset.categoryId && matches(preset));
    if (uncategorized.length > 0) {
      groups.push({ id: 'other', name: t('editor.other'), presets: uncategorized });
    }

    const result = groups.filter((group) => group.presets.length > 0);

    // Избранное — отдельная группа сверху (пресет может дублироваться в своём сегменте).
    const favorites = presets.filter((preset) => preset.isFavorite && matches(preset));
    return favorites.length > 0
      ? [{ id: 'favorites', name: t('editor.favorites'), presets: favorites }, ...result]
      : result;
  }, [categories, presets, paletteSearch, t]);

  const addBlock = (preset: BlockPreset) => {
    const newNode: CanvasFlowNode = {
      // Стабильный UUID: backend сохраняет id узла как есть (без ремапа).
      id: crypto.randomUUID(),
      type: 'diagramNode',
      position: { x: 120 + nodes.length * 24, y: 80 + nodes.length * 18 },
      data: {
        presetId: preset.id,
        type: preset.key,
        title: preset.name,
        fields: {},
      },
    };
    takeSnapshot();
    setNodes((current) => [...current, newNode]);
  };

  // В режиме text/sticky клик по пустому холсту ставит элемент в точке клика и возвращает select.
  const buildPlacedNode = (tool: 'text' | 'sticky', position: { x: number; y: number }): CanvasFlowNode => {
    if (tool === 'sticky') {
      return {
        id: crypto.randomUUID(),
        type: 'stickyNode',
        position,
        width: STICKY_DEFAULT_SIZE,
        height: STICKY_DEFAULT_SIZE,
        data: { text: '', color: DEFAULT_STICKY_COLOR },
        selected: true,
      };
    }
    return {
      id: crypto.randomUUID(),
      type: 'textNode',
      position,
      data: { text: '' },
      selected: true,
    };
  };

  const handlePaneClick = (event: ReactMouseEvent) => {
    setCanvasContextMenu(null);
    if (!editable || (tool !== 'text' && tool !== 'sticky')) return;
    const instance = rfInstance.current;
    if (!instance) return;

    const position = instance.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    takeSnapshot();
    setNodes((current) => [...current, buildPlacedNode(tool, position)]);
    setTool('select');
  };

  const openNodeContextMenu = (event: ReactMouseEvent, node: CanvasFlowNode) => {
    if (!editable) return;
    if (isInputLikeTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();

    if (!selectedNodeIds.includes(node.id)) {
      selectOnlyNode(node.id);
    }
    setCanvasContextMenu({
      kind: 'node',
      nodeId: node.id,
      x: event.clientX,
      y: event.clientY,
    });
  };

  const openEdgeContextMenu = (event: ReactMouseEvent, edge: CanvasFlowEdge) => {
    if (!editable) return;
    event.preventDefault();
    event.stopPropagation();

    if (!selectedEdgeIds.includes(edge.id)) {
      selectOnlyEdge(edge.id);
    }
    setCanvasContextMenu({
      kind: 'edge',
      edgeId: edge.id,
      x: event.clientX,
      y: event.clientY,
    });
  };

  // Переключает «избранное» у пресета: оптимистично обновляем флаг и синхронизируем с backend.
  const toggleFavorite = async (preset: BlockPreset) => {
    const workspaceId = project?.workspaceId;
    if (!workspaceId) return;

    const next = !preset.isFavorite;
    setPresets((current) =>
      current.map((item) =>
        item.id === preset.id ? { ...item, isFavorite: next } : item,
      ),
    );
    try {
      await (next
        ? addBlockPresetFavorite(workspaceId, preset.id)
        : removeBlockPresetFavorite(workspaceId, preset.id));
    } catch (caught) {
      // Откат флага при ошибке.
      setPresets((current) =>
        current.map((item) =>
          item.id === preset.id ? { ...item, isFavorite: preset.isFavorite } : item,
        ),
      );
      setError(getFriendlyErrorMessage(caught));
    }
  };

  const updateSelectedNode = (patch: Partial<CanvasNodeData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'diagramNode'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
    );
  };

  const updateSelectedNodeField = (key: string, value: unknown) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'diagramNode'
          ? { ...node, data: { ...node.data, fields: { ...(node.data.fields ?? {}), [key]: value } } }
          : node,
      ),
    );
  };

  // Патч выбранной текст-ноды (размер шрифта, выравнивание).
  const updateSelectedTextNode = (patch: Partial<CanvasTextData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'textNode'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
    );
  };

  // Патч выбранного стикера (цвет).
  const updateSelectedStickyNode = (patch: Partial<CanvasStickyData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId && node.type === 'stickyNode'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
    );
  };

  const updateSelectedEdgeLabel = (label: string) => {
    if (!selectedEdgeId) return;
    setEdges((current) =>
      current.map((edge) =>
        edge.id === selectedEdgeId ? { ...edge, data: { ...edge.data, label } } : edge,
      ),
    );
  };

  const selectOnlyNode = (nodeId: string) => {
    setNodes((current) =>
      current.map((node) =>
        node.id === nodeId
          ? { ...node, selected: true }
          : node.selected
            ? { ...node, selected: false }
            : node,
      ),
    );
    setEdges((current) =>
      current.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
    );
    setSelection([nodeId], []);
  };

  const selectOnlyEdge = (edgeId: string) => {
    setNodes((current) =>
      current.map((node) => (node.selected ? { ...node, selected: false } : node)),
    );
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? { ...edge, selected: true }
          : edge.selected
            ? { ...edge, selected: false }
            : edge,
      ),
    );
    setSelection([], [edgeId]);
  };

  const cloneNode = (node: CanvasFlowNode, id: string): CanvasFlowNode => {
    const position = { x: node.position.x + 32, y: node.position.y + 32 };
    const base = {
      ...node,
      id,
      position,
      selected: true,
    };

    switch (node.type) {
      case 'diagramNode':
        return {
          ...base,
          type: 'diagramNode',
          data: {
            ...node.data,
            fields: { ...(node.data.fields ?? {}) },
          },
        };
      case 'textNode':
        return { ...base, type: 'textNode', data: { ...node.data } };
      case 'stickyNode':
        return { ...base, type: 'stickyNode', data: { ...node.data } };
      case 'shapeNode':
        return { ...base, type: 'shapeNode', data: { ...node.data } };
    }
  };

  const duplicateNode = (nodeId: string) => {
    const node = nodes.find((item) => item.id === nodeId);
    if (!node) return;

    const duplicatedId = crypto.randomUUID();
    const duplicated = cloneNode(node, duplicatedId);
    takeSnapshot();
    setNodes((current) => [
      ...current.map((item) => (item.selected ? { ...item, selected: false } : item)),
      duplicated,
    ]);
    setEdges((current) =>
      current.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
    );
    setSelection([duplicatedId], []);
    setCanvasContextMenu(null);
  };

  const deleteNodeById = (nodeId: string) => {
    takeSnapshot();
    setNodes((current) => current.filter((node) => node.id !== nodeId));
    setEdges((current) =>
      current.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
    );
    clearSelection();
    setCanvasContextMenu(null);
  };

  const deleteEdgeById = (edgeId: string) => {
    takeSnapshot();
    setEdges((current) => current.filter((edge) => edge.id !== edgeId));
    clearSelection();
    setCanvasContextMenu(null);
  };

  const deleteContextTarget = () => {
    if (!canvasContextMenu) return;

    if (
      (canvasContextMenu.kind === 'node' && selectedNodeIds.includes(canvasContextMenu.nodeId)) ||
      (canvasContextMenu.kind === 'edge' && selectedEdgeIds.includes(canvasContextMenu.edgeId))
    ) {
      deleteSelected();
      setCanvasContextMenu(null);
      return;
    }

    if (canvasContextMenu.kind === 'node') {
      deleteNodeById(canvasContextMenu.nodeId);
      return;
    }
    deleteEdgeById(canvasContextMenu.edgeId);
  };

  // Снимок перед редактированием поля в Properties: один шаг истории на один фокус поля.
  const beginPropertyEdit = (key: string) => {
    if (!editable || propertyEditSnapshotRef.current === key) {
      return;
    }
    takeSnapshot();
    propertyEditSnapshotRef.current = key;
  };

  const endPropertyEdit = () => {
    propertyEditSnapshotRef.current = null;
  };

  // Точечный патч выбранной связи (сторона привязки, маркеры) — дискретное действие.
  const patchSelectedEdge = (patch: Partial<CanvasFlowEdge>) => {
    if (!selectedEdgeId) return;
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => (edge.id === selectedEdgeId ? { ...edge, ...patch } : edge)),
    );
  };

  // Flow — необязательный упорядоченный слой поверх существующих связей.
  const flowEdges = useMemo(
    () =>
      edges
        .filter((edge) => typeof edge.data?.flowOrder === 'number')
        .sort((left, right) => (left.data?.flowOrder ?? 0) - (right.data?.flowOrder ?? 0)),
    [edges],
  );

  const selectFlowEdge = (edgeId: string) => {
    setNodes((current) =>
      current.map((node) => (node.selected ? { ...node, selected: false } : node)),
    );
    setEdges((current) =>
      current.map((edge) => ({ ...edge, selected: edge.id === edgeId })),
    );
    setSelection([], [edgeId]);
  };

  const addFlowStep = (edgeId: string) => {
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              data: {
                ...edge.data,
                flowOrder: flowEdges.length + 1,
                flowTitle:
                  edge.data?.flowTitle ??
                  edge.data?.label ??
                  t('editor.flowStepDefault', { number: flowEdges.length + 1 }),
              },
            }
          : edge,
      ),
    );
  };

  const patchFlowStep = (edgeId: string, patch: Partial<CanvasEdgeData>) => {
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId ? { ...edge, data: { ...edge.data, ...patch } } : edge,
      ),
    );
  };

  const moveFlowStep = (edgeId: string, direction: -1 | 1) => {
    const index = flowEdges.findIndex((edge) => edge.id === edgeId);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= flowEdges.length) return;

    const reordered = [...flowEdges];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
    const orders = new Map(reordered.map((edge, order) => [edge.id, order + 1]));

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => {
        const flowOrder = orders.get(edge.id);
        return flowOrder ? { ...edge, data: { ...edge.data, flowOrder } } : edge;
      }),
    );
  };

  const removeFlowStep = (edgeId: string) => {
    const remainingIds = flowEdges
      .filter((edge) => edge.id !== edgeId)
      .map((edge) => edge.id);
    const orders = new Map(remainingIds.map((id, order) => [id, order + 1]));

    takeSnapshot();
    setEdges((current) =>
      current.map((edge) => {
        if (edge.id === edgeId) {
          const data = { ...edge.data };
          delete data.flowOrder;
          delete data.flowTitle;
          delete data.flowDescription;
          return { ...edge, data };
        }
        const flowOrder = orders.get(edge.id);
        return flowOrder ? { ...edge, data: { ...edge.data, flowOrder } } : edge;
      }),
    );
  };

  // Меняет местами начало и конец связи: узлы, стороны привязки и маркеры.
  const swapEdgeDirection = (edgeId: string) => {
    takeSnapshot();
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              source: edge.target,
              target: edge.source,
              sourceHandle: edge.targetHandle ?? DEFAULT_TARGET_SIDE,
              targetHandle: edge.sourceHandle ?? DEFAULT_SOURCE_SIDE,
              markerStart: edge.markerEnd,
              markerEnd: edge.markerStart,
            }
          : edge,
      ),
    );
  };

  const swapSelectedEdgeDirection = () => {
    if (!selectedEdgeId) return;
    swapEdgeDirection(selectedEdgeId);
  };

  const swapContextEdgeDirection = () => {
    if (canvasContextMenu?.kind !== 'edge') return;
    swapEdgeDirection(canvasContextMenu.edgeId);
    setCanvasContextMenu(null);
  };

  // Удаляет весь выбор: ноды + связи, привязанные к ним, + явно выбранные связи.
  const deleteSelected = () => {
    const nodeIds = new Set(selectedNodeIds);
    const edgeIds = new Set(selectedEdgeIds);
    if (nodeIds.size === 0 && edgeIds.size === 0) return;

    takeSnapshot();
    if (nodeIds.size > 0) {
      setNodes((current) => current.filter((node) => !nodeIds.has(node.id)));
    }
    setEdges((current) =>
      current.filter(
        (edge) =>
          !edgeIds.has(edge.id) && !nodeIds.has(edge.source) && !nodeIds.has(edge.target),
      ),
    );
    clearSelection();
  };

  const save = async () => {
    setStatus(t('editor.statusSaving'));
    setError('');

    if (!diagramMeta.id || !diagramMeta.updatedAt) {
      setStatus(t('editor.statusNotSaved'));
      setError(t('editor.saveRequiresProject'));
      return;
    }

    try {
      // Снимаем preview-тамбнейл текущей схемы; ошибка генерации не должна срывать сохранение.
      const previewImage = await captureDiagramPreview(nodes);
      const saved = await saveDiagram({
        ...diagram,
        id: diagramMeta.id,
        // Optimistic lock: с каким updatedAt диаграмма была загружена/сохранена в последний раз.
        updatedAt: diagramMeta.updatedAt,
        previewImage,
      });
      setDiagramMeta({
        id: saved.id,
        projectId: saved.projectId ?? diagramMeta.projectId,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      });
      setTitle(saved.title);
      replaceBoard(
        saved.nodes,
        saved.edges.map((edge) => ({ ...edge, data: { ...edge.data, editable: true } })),
      );
      setStatus(t('editor.statusSaved'));

      if (!diagramId && saved.id) {
        navigate(`/diagrams/editor/${saved.id}`, { replace: true });
      }
    } catch (caught) {
      setStatus(t('editor.statusNotSaved'));
      setError(getFriendlyErrorMessage(caught));
    }
  };

  // Сохраняем выбор секции и свёрнутость rail-панели между сессиями.
  useEffect(() => {
    localStorage.setItem(ASIDE_PANEL_KEY, activePanel);
  }, [activePanel]);

  useEffect(() => {
    localStorage.setItem(ASIDE_COLLAPSED_KEY, asideCollapsed ? '1' : '0');
  }, [asideCollapsed]);

  useEffect(() => {
    if (!canvasContextMenu) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCanvasContextMenu(null);
      }
    };
    const close = () => setCanvasContextMenu(null);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('click', close);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('click', close);
      window.removeEventListener('resize', close);
    };
  }, [canvasContextMenu]);

  // Хоткеи инструментов (FigJam-стиль) + undo/redo. Игнорируем ввод в полях.
  useEffect(() => {
    if (!editable) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = isInputLikeTarget(target);

      // Undo/redo: Cmd/Ctrl+Z (redo — +Shift или Ctrl+Y). В полях не трогаем — там нативный undo.
      if ((event.metaKey || event.ctrlKey) && !inField) {
        const lower = event.key.toLowerCase();
        if (lower === 'z') {
          event.preventDefault();
          if (event.shiftKey) redo();
          else undo();
          return;
        }
        if (lower === 'y') {
          event.preventDefault();
          redo();
          return;
        }
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (inField) return;

      const key = event.key.toLowerCase();
      if (key === 'v') setTool('select');
      else if (key === 'h') setTool('hand');
      else if (key === 't') setTool('text');
      else if (key === 's') setTool('sticky');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editable, setTool, undo, redo]);

  // Клик по иконке секции в rail: переключает секцию и раскрывает свёрнутый aside.
  const selectPanel = (panel: EditorPanel) => {
    setActivePanel(panel);
    setAsideCollapsed(false);
  };

  // Создаёт новую диаграмму в текущем проекте и открывает её в редакторе.
  const createProjectDiagram = async () => {
    if (!diagramMeta.projectId) return;
    setError('');
    try {
      const created = await mainApi.createDiagram(diagramMeta.projectId, {
        name: `Untitled ${projectDiagrams.length + 1}`,
      });
      navigate(`/diagrams/editor/${created.id}`);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    }
  };

  // Доступность секций rail-панели и эффективная активная секция с фолбэком.
  const showDiagramsPanel = Boolean(diagramMeta.projectId);
  const showBlocksPanel = editable;
  const showFlowPanel = editable;
  const hasRail = showDiagramsPanel || showBlocksPanel || showFlowPanel;
  const effectivePanel: EditorPanel =
    activePanel === 'blocks' && showBlocksPanel
      ? 'blocks'
      : activePanel === 'flow' && showFlowPanel
        ? 'flow'
      : activePanel === 'diagrams' && showDiagramsPanel
        ? 'diagrams'
        : showDiagramsPanel
          ? 'diagrams'
          : 'blocks';
  const asideOpen = hasRail && !asideCollapsed;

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
      : tool === 'text' || tool === 'sticky'
        ? {
            // Режим расстановки: клик по холсту создаёт элемент (handlePaneClick).
            selectionOnDrag: false,
            nodesDraggable: false,
            className: tool === 'text' ? 'cursor-text' : 'cursor-copy',
          }
        : {
            nodesDraggable: editable,
          };

  // Локализованная подпись маркера конца связи (literal-ключи для типизированного t).
  const markerLabel = (kind: EdgeMarkerKind) => {
    switch (kind) {
      case 'none':
        return t('editor.markerNone');
      case 'arrow':
        return t('editor.markerArrow');
      case 'arrowclosed':
        return t('editor.markerArrowClosed');
    }
  };

  return (
    <main className="bg-background flex h-screen flex-col">
      <header className="flex items-center gap-3 border-b px-4 py-2.5">
        <Link to="/" className="flex items-center gap-2">
          <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md">
            <Hexagon className="size-4" />
          </span>
          <span className="hidden text-sm font-semibold tracking-tight sm:inline">System Atlas</span>
        </Link>

        <Input
          aria-label={t('editor.titleAria')}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="max-w-xs"
          disabled={!editable}
        />

        {access.workspaceName ? (
          <span className="text-muted-foreground hidden text-xs md:inline">
            {access.workspaceName} · {access.projectName} · {access.role}
          </span>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          {error ? (
            <span className="text-destructive mr-1 max-w-[18rem] truncate text-xs" title={error}>
              {error}
            </span>
          ) : (
            <span className="text-muted-foreground mr-1 text-xs">{status}</span>
          )}
          {editable ? (
            <>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  onClick={undo}
                  disabled={!canUndo}
                  aria-label={t('editor.undo')}
                  title={t('editor.undo')}
                >
                  <Undo2 />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  onClick={redo}
                  disabled={!canRedo}
                  aria-label={t('editor.redo')}
                  title={t('editor.redo')}
                >
                  <Redo2 />
                </Button>
              </div>
              <Button variant="outline" size="sm" type="button" onClick={save}>
                <Save />
                {t('editor.save')}
              </Button>
            </>
          ) : (
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Lock className="size-3.5" />
              {t('editor.readOnly')}
            </span>
          )}
          {project && canCreateProject(access.role) ? (
            <Button
              variant="ghost"
              size="icon"
              type="button"
              aria-label={t('editor.projectSettingsAria')}
              onClick={() => setIsProjectSettingsOpen(true)}
            >
              <Settings />
            </Button>
          ) : null}
          <ThemeToggle />
        </div>
      </header>

      {project ? (
        <ProjectSettingsDialog
          project={project}
          role={access.role}
          open={isProjectSettingsOpen}
          onOpenChange={setIsProjectSettingsOpen}
          onUpdated={(updated) => {
            setProject(updated);
            setAccess((prev) => ({ ...prev, projectName: updated.name }));
          }}
          onDeleted={() => navigate('/')}
        />
      ) : null}

      {renameDiagram ? (
        <RenameDialog
          open={renameDiagram !== null}
          onOpenChange={(open) => {
            if (!open) setRenameDiagram(null);
          }}
          title={t('editor.renameTitle')}
          label={t('common:field.name')}
          initialValue={renameDiagram.name}
          onSubmit={async (name) => {
            const updated = await mainApi.renameDiagram(renameDiagram.id, name);
            setProjectDiagrams((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item)),
            );
            if (renameDiagram.id === diagramMeta.id) {
              setTitle(updated.name);
            }
          }}
        />
      ) : null}

      {deleteDiagram ? (
        <ConfirmDialog
          open={deleteDiagram !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteDiagram(null);
          }}
          title={t('editor.deleteTitle')}
          description={t('editor.deleteDescription')}
          confirmLabel={t('editor.deleteTitle')}
          busyLabel={t('editor.deleting')}
          destructive
          onConfirm={async () => {
            await mainApi.deleteDiagram(deleteDiagram.id);
            const remaining = projectDiagrams.filter((item) => item.id !== deleteDiagram.id);
            setProjectDiagrams(remaining);
            // Если удалили открытую диаграмму — переключаемся на соседнюю или на главную.
            if (deleteDiagram.id === diagramMeta.id) {
              navigate(remaining[0] ? `/diagrams/editor/${remaining[0].id}` : '/');
            }
          }}
        />
      ) : null}

      <PresetsProvider value={presetsMap}>
      <EditableProvider value={editable}>
      <div className="flex min-h-0 flex-1">
        {hasRail ? (
          <div className="bg-sidebar flex shrink-0 border-r">
            {/* Узкий rail: переключение секции aside и его сворачивание. */}
            <div className="flex w-11 shrink-0 flex-col items-center gap-1 py-2">
              <button
                type="button"
                onClick={() => setAsideCollapsed((value) => !value)}
                aria-label={asideOpen ? t('editor.collapsePanel') : t('editor.expandPanel')}
                title={asideOpen ? t('editor.collapsePanel') : t('editor.expandPanel')}
                className="text-muted-foreground hover:text-foreground hover:bg-accent/50 flex size-8 items-center justify-center rounded-md transition-colors"
              >
                {asideOpen ? (
                  <PanelLeftClose className="size-4" />
                ) : (
                  <PanelLeftOpen className="size-4" />
                )}
              </button>
              <div className="bg-border my-1 h-px w-5" />
              {showDiagramsPanel ? (
                <button
                  type="button"
                  onClick={() => selectPanel('diagrams')}
                  aria-label={t('editor.diagrams')}
                  title={t('editor.diagrams')}
                  className={cn(
                    'flex size-8 items-center justify-center rounded-md transition-colors',
                    asideOpen && effectivePanel === 'diagrams'
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/50',
                  )}
                >
                  <Files className="size-4" />
                </button>
              ) : null}
              {showBlocksPanel ? (
                <button
                  type="button"
                  onClick={() => selectPanel('blocks')}
                  aria-label={t('editor.blocks')}
                  title={t('editor.blocks')}
                  className={cn(
                    'flex size-8 items-center justify-center rounded-md transition-colors',
                    asideOpen && effectivePanel === 'blocks'
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/50',
                  )}
                >
                  <Shapes className="size-4" />
                </button>
              ) : null}
              {showFlowPanel ? (
                <button
                  type="button"
                  onClick={() => selectPanel('flow')}
                  aria-label={t('editor.flow')}
                  title={t('editor.flow')}
                  className={cn(
                    'flex size-8 items-center justify-center rounded-md transition-colors',
                    asideOpen && effectivePanel === 'flow'
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/50',
                  )}
                >
                  <ListOrdered className="size-4" />
                </button>
              ) : null}
            </div>

            {asideOpen ? (
              <aside className="flex w-56 shrink-0 flex-col gap-3 overflow-auto border-l p-3">
                {effectivePanel === 'diagrams' && showDiagramsPanel ? (
                  <div className="grid gap-1.5">
                    <div className="flex items-center justify-between px-1">
                      <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
                        {t('editor.diagrams')}
                      </p>
                      {editable ? (
                        <button
                          type="button"
                          onClick={createProjectDiagram}
                          aria-label={t('editor.newDiagram')}
                          className="text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <FilePlus2 className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                    {/* modal=false: цепочка ContextMenu→Dialog иначе оставляет pointer-events:none на body. */}
                    {projectDiagrams.map((item) => (
                      <ContextMenu key={item.id} modal={false}>
                        <ContextMenuTrigger asChild>
                          <button
                            type="button"
                            onClick={() => navigate(`/diagrams/editor/${item.id}`)}
                            className={cn(
                              'flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                              item.id === diagramMeta.id
                                ? 'bg-accent text-accent-foreground'
                                : 'text-muted-foreground hover:text-foreground hover:bg-accent/50',
                            )}
                          >
                            <FileText className="size-3.5 shrink-0" />
                            <span className="min-w-0 flex-1 truncate">{item.name}</span>
                          </button>
                        </ContextMenuTrigger>
                        {editable ? (
                          <ContextMenuContent>
                            <ContextMenuItem onSelect={() => setRenameDiagram(item)}>
                              <Pencil />
                              {t('common:action.rename')}
                            </ContextMenuItem>
                            <ContextMenuSeparator />
                            <ContextMenuItem
                              variant="destructive"
                              onSelect={() => setDeleteDiagram(item)}
                            >
                              <Trash2 />
                              {t('editor.deleteTitle')}
                            </ContextMenuItem>
                          </ContextMenuContent>
                        ) : null}
                      </ContextMenu>
                    ))}
                  </div>
                ) : null}

                {effectivePanel === 'blocks' && showBlocksPanel ? (
                  <>
                    <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
                      {t('editor.blocks')}
                    </p>
                    {presetsLoaded && !presetsError && presets.length > 0 ? (
                      <div className="relative">
                        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                        <Input
                          value={paletteSearch}
                          onChange={(event) => setPaletteSearch(event.target.value)}
                          placeholder={t('editor.searchBlocks')}
                          className="h-8 pl-8 text-sm"
                        />
                      </div>
                    ) : null}

                    {!presetsLoaded ? (
                      <p className="text-muted-foreground px-1 text-xs">{t('editor.loadingBlocks')}</p>
                    ) : presetsError ? (
                      <p className="text-destructive px-1 text-xs">{presetsError}</p>
                    ) : presets.length === 0 ? (
                      <p className="text-muted-foreground px-1 text-xs">{t('editor.noBlocks')}</p>
                    ) : paletteGroups.length === 0 ? (
                      <p className="text-muted-foreground px-1 text-xs">{t('editor.noMatches')}</p>
                    ) : null}

                    {paletteGroups.map((group) => (
                      <div key={group.id} className="grid gap-1.5">
                        <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
                          {group.name}
                        </p>
                        {group.presets.map((preset) => {
                          const Icon = resolveBlockIcon(preset.icon);

                          return (
                            <div key={preset.id} className="group/preset relative">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="w-full justify-start pr-8"
                                onClick={() => addBlock(preset)}
                              >
                                <Icon />
                                <span className="truncate">{preset.name}</span>
                              </Button>
                              <button
                                type="button"
                                onClick={() => toggleFavorite(preset)}
                                aria-label={
                                  preset.isFavorite
                                    ? t('editor.removeFavorite')
                                    : t('editor.addFavorite')
                                }
                                title={
                                  preset.isFavorite
                                    ? t('editor.removeFavorite')
                                    : t('editor.addFavorite')
                                }
                                className={cn(
                                  'absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 transition-colors',
                                  preset.isFavorite
                                    ? 'text-amber-500'
                                    : 'text-muted-foreground hover:text-foreground opacity-0 group-hover/preset:opacity-100',
                                )}
                              >
                                <Star
                                  className={cn(
                                    'size-3.5',
                                    preset.isFavorite && 'fill-current',
                                  )}
                                />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </>
                ) : null}

                {effectivePanel === 'flow' && showFlowPanel ? (
                  <FlowPanel
                    nodes={nodes}
                    edges={edges}
                    selectedEdgeId={selectedEdgeId}
                    onSelectEdge={selectFlowEdge}
                    onAddStep={addFlowStep}
                    onPatchStep={patchFlowStep}
                    onMoveStep={moveFlowStep}
                    onRemoveStep={removeFlowStep}
                    onBeginEdit={beginPropertyEdit}
                    onEndEdit={endPropertyEdit}
                  />
                ) : null}
              </aside>
            ) : null}
          </div>
        ) : null}

        <div className="relative flex min-w-0 flex-1">
          <AtlasCanvas
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onReconnect={editable ? onReconnect : undefined}
            edgesReconnectable={editable}
            onSelectionChange={onSelectionChange}
            onNodeContextMenu={openNodeContextMenu}
            onEdgeContextMenu={openEdgeContextMenu}
            onInit={(instance) => {
              rfInstance.current = instance;
            }}
            onPaneClick={handlePaneClick}
            connectionMode={ConnectionMode.Loose}
            nodesConnectable={editable}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            defaultEdgeOptions={{
              type: 'labeled',
              markerEnd: { type: MarkerType.ArrowClosed },
            }}
            {...toolCanvasProps}
          >
            <SelectionBounds nodeIds={selectedNodeIds} />
          </AtlasCanvas>
          {editable ? <Toolbar tool={tool} onToolChange={setTool} /> : null}
          {editable && canvasContextMenu ? (
            <div
              className="bg-popover text-popover-foreground fixed z-50 min-w-40 overflow-hidden rounded-md border p-1 shadow-md"
              style={{
                left: canvasContextMenu.x,
                top: canvasContextMenu.y,
              }}
              onClick={(event) => event.stopPropagation()}
              onContextMenu={(event) => event.preventDefault()}
            >
              {canvasContextMenu.kind === 'node' && contextMenuNode ? (
                <button
                  type="button"
                  className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm"
                  onClick={() => duplicateNode(contextMenuNode.id)}
                >
                  <Copy className="size-4" />
                  {t('editor.duplicate')}
                </button>
              ) : null}

              {canvasContextMenu.kind === 'edge' && contextMenuEdge ? (
                <button
                  type="button"
                  className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm"
                  onClick={swapContextEdgeDirection}
                >
                  <ArrowLeftRight className="size-4" />
                  {t('editor.swapDirection')}
                </button>
              ) : null}

              <button
                type="button"
                className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm"
                onClick={deleteContextTarget}
              >
                <Trash2 className="size-4" />
                {t('editor.delete')}
              </button>
            </div>
          ) : null}
        </div>

        {selectedNode || selectedEdge || isGroupSelection ? (
        <aside className="w-72 shrink-0 overflow-auto border-l p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
              {isGroupSelection ? t('editor.selection') : t('editor.properties')}
            </p>
            {editable ? (
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={deleteSelected}
                aria-label={t('editor.deleteSelected')}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 />
              </Button>
            ) : null}
          </div>

          {isGroupSelection ? (
            <p className="text-muted-foreground text-sm">
              {t('editor.selectedCount', { count: totalSelected })}
            </p>
          ) : selectedBlockNode ? (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="block-label">{t('editor.blockLabel')}</Label>
                <Input
                  id="block-label"
                  value={selectedBlockNode.data.title}
                  onBlur={endPropertyEdit}
                  onChange={(event) => {
                    beginPropertyEdit(`node:${selectedBlockNode.id}:title`);
                    updateSelectedNode({ title: event.target.value });
                  }}
                  disabled={!editable}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="block-note">{t('editor.note')}</Label>
                <Input
                  id="block-note"
                  value={selectedBlockNode.data.description ?? ''}
                  onBlur={endPropertyEdit}
                  onChange={(event) => {
                    beginPropertyEdit(`node:${selectedBlockNode.id}:description`);
                    updateSelectedNode({ description: event.target.value });
                  }}
                  disabled={!editable}
                />
              </div>
              {selectedPreset ? (
                <BlockFieldsForm
                  fields={selectedPreset.fields}
                  values={selectedBlockNode.data.fields ?? {}}
                  editable={editable}
                  onEditStart={(key) => beginPropertyEdit(`node:${selectedBlockNode.id}:field:${key}`)}
                  onEditEnd={endPropertyEdit}
                  onChange={updateSelectedNodeField}
                />
              ) : null}
            </div>
          ) : selectedTextNode ? (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="text-font-size">{t('editor.textFontSize')}</Label>
                <Input
                  id="text-font-size"
                  type="number"
                  min={8}
                  max={96}
                  value={selectedTextNode.data.fontSize ?? DEFAULT_TEXT_FONT_SIZE}
                  onBlur={endPropertyEdit}
                  onChange={(event) => {
                    beginPropertyEdit(`node:${selectedTextNode.id}:fontSize`);
                    updateSelectedTextNode({ fontSize: Number(event.target.value) || undefined });
                  }}
                  disabled={!editable}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="text-align">{t('editor.textAlign')}</Label>
                <Select
                  value={selectedTextNode.data.align ?? 'left'}
                  onValueChange={(value) => {
                    beginPropertyEdit(`node:${selectedTextNode.id}:align`);
                    updateSelectedTextNode({ align: value as TextAlign });
                    endPropertyEdit();
                  }}
                  disabled={!editable}
                >
                  <SelectTrigger id="text-align" className="w-full" size="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">{t('editor.textAlignLeft')}</SelectItem>
                    <SelectItem value="center">{t('editor.textAlignCenter')}</SelectItem>
                    <SelectItem value="right">{t('editor.textAlignRight')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : selectedStickyNode ? (
            <div className="grid gap-2">
              <Label>{t('editor.stickyColor')}</Label>
              <div className="flex flex-wrap gap-2">
                {STICKY_COLOR_KEYS.map((color) => {
                  const active = (selectedStickyNode.data.color ?? DEFAULT_STICKY_COLOR) === color;

                  return (
                    <button
                      key={color}
                      type="button"
                      disabled={!editable}
                      onClick={() => {
                        beginPropertyEdit(`node:${selectedStickyNode.id}:color`);
                        updateSelectedStickyNode({ color });
                        endPropertyEdit();
                      }}
                      aria-label={color}
                      aria-pressed={active}
                      className={cn(
                        'size-7 rounded-md border transition-transform',
                        STICKY_COLORS[color],
                        active ? 'ring-primary scale-110 ring-2' : 'hover:scale-105',
                      )}
                    />
                  );
                })}
              </div>
            </div>
          ) : selectedEdge ? (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="arrow-label">{t('editor.arrowLabel')}</Label>
                <Input
                  id="arrow-label"
                  value={(selectedEdge.data?.label ?? '').toString()}
                  onBlur={endPropertyEdit}
                  onChange={(event) => {
                    beginPropertyEdit(`edge:${selectedEdge.id}:label`);
                    updateSelectedEdgeLabel(event.target.value);
                  }}
                  disabled={!editable}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-2">
                  <Label>{t('editor.markerStart')}</Label>
                  <Select
                    value={markerToKind(selectedEdge.markerStart)}
                    onValueChange={(value) =>
                      patchSelectedEdge({ markerStart: kindToMarker(value as EdgeMarkerKind) })
                    }
                    disabled={!editable}
                  >
                    <SelectTrigger className="w-full" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EDGE_MARKER_KINDS.map((kind) => (
                        <SelectItem key={kind} value={kind}>
                          {markerLabel(kind)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>{t('editor.markerEnd')}</Label>
                  <Select
                    value={markerToKind(selectedEdge.markerEnd)}
                    onValueChange={(value) =>
                      patchSelectedEdge({ markerEnd: kindToMarker(value as EdgeMarkerKind) })
                    }
                    disabled={!editable}
                  >
                    <SelectTrigger className="w-full" size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EDGE_MARKER_KINDS.map((kind) => (
                        <SelectItem key={kind} value={kind}>
                          {markerLabel(kind)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {editable ? (
                <>
                  <p className="text-muted-foreground text-xs">{t('editor.reconnectHint')}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={swapSelectedEdgeDirection}
                  >
                    <ArrowLeftRight />
                    {t('editor.swapDirection')}
                  </Button>
                </>
              ) : null}
            </div>
          ) : null}
        </aside>
        ) : null}
      </div>
      </EditableProvider>
      </PresetsProvider>
    </main>
  );
}
