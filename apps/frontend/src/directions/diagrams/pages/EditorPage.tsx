// Отвечает за единый экран диаграммы: canvas, блоки и свойства; read-only режим по роли workspace.

import {
  addEdge,
  MarkerType,
  useEdgesState,
  useNodesState,
  type Connection,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import { Hexagon, Lock, Save, Search, Settings, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { AtlasCanvas } from '@/shared/canvas/AtlasCanvas';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { ThemeToggle } from '@/shared/ui/theme-toggle';
import { mainApi } from '@/modules/core/api';
import { ProjectSettingsDialog } from '@/modules/core/components/ProjectSettingsDialog';
import type { Project } from '@/modules/core/types';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateDiagram, canCreateProject, type WorkspaceRole } from '@/shared/types/roles';
import { getDiagram, saveDiagram } from '../api/diagrams';
import { getBlockPresetCategories, getBlockPresets } from '../api/blockPresets';
import { captureDiagramPreview } from '../utils/diagramSnapshot';
import { createBlankDiagram } from '../data/blankDiagram';
import { BlockFieldsForm } from '../components/BlockFieldsForm';
import { DiagramNode } from '../components/DiagramNode';
import { LabeledEdge } from '../components/LabeledEdge';
import { resolveBlockIcon } from '../presets/icons';
import { PresetsProvider } from '../presets/presetsContext';
import type { BlockPreset, BlockPresetCategory } from '../types/presets';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
  CanvasNodeData,
  EditorDiagram,
} from '../types/editor';

const nodeTypes = { diagramNode: DiagramNode };
const edgeTypes = { labeled: LabeledEdge };

type DiagramMeta = Pick<EditorDiagram, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>;

type AccessMeta = {
  workspaceName?: string;
  projectName?: string;
  role?: WorkspaceRole;
};

export function EditorPage() {
  const { diagramId } = useParams();
  const navigate = useNavigate();
  const [diagramMeta, setDiagramMeta] = useState<DiagramMeta>({});
  const [access, setAccess] = useState<AccessMeta>({});
  const [project, setProject] = useState<Project | null>(null);
  const [isProjectSettingsOpen, setIsProjectSettingsOpen] = useState(false);
  const [presets, setPresets] = useState<BlockPreset[]>([]);
  const [categories, setCategories] = useState<BlockPresetCategory[]>([]);
  const [paletteSearch, setPaletteSearch] = useState('');
  const [presetsLoaded, setPresetsLoaded] = useState(false);
  const [presetsError, setPresetsError] = useState('');
  const [editable, setEditable] = useState(true);
  const [title, setTitle] = useState('Untitled diagram');
  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<CanvasFlowEdge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [status, setStatus] = useState('Ready');
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    async function load() {
      setStatus('Loading...');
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
        setNodes(diagram.nodes);
        setEdges(diagram.edges.map((edge) => ({ ...edge, data: { ...edge.data, editable: canEdit } })));
        setPresetsLoaded(true);
        setStatus(canEdit ? 'Ready' : 'Read-only');
      } catch {
        const fallback = createBlankDiagram();
        if (!mounted) return;
        setEditable(true);
        setTitle(fallback.title);
        setNodes(fallback.nodes);
        setEdges(fallback.edges);
        setPresetsLoaded(true);
        setStatus('Blank diagram');
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, [diagramId, setEdges, setNodes]);

  const selectedNode = useMemo(
    () => nodes.find((node) => node.id === selectedNodeId),
    [nodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () => edges.find((edge) => edge.id === selectedEdgeId),
    [edges, selectedEdgeId],
  );

  const selectedPreset = presets.find(
    (preset) => preset.id === selectedNode?.data.presetId,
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
      setEdges((current) =>
        addEdge<CanvasFlowEdge>(
          {
            ...connection,
            id: `e-${connection.source}-${connection.target}-${Date.now()}`,
            type: 'labeled',
            data: { label: 'Next', labelPosition: 0.5, editable: true },
            markerEnd: { type: MarkerType.ArrowClosed },
          },
          current,
        ),
      );
    },
    [setEdges],
  );

  const onSelectionChange = useCallback(({ nodes, edges }: OnSelectionChangeParams) => {
    setSelectedNodeId(nodes[0]?.id ?? null);
    setSelectedEdgeId(edges[0]?.id ?? null);
  }, []);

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
      groups.push({ id: 'other', name: 'Other', presets: uncategorized });
    }

    return groups.filter((group) => group.presets.length > 0);
  }, [categories, presets, paletteSearch]);

  const addBlock = (preset: BlockPreset) => {
    const newNode: CanvasFlowNode = {
      id: `${preset.key}-${Date.now()}`,
      type: 'diagramNode',
      position: { x: 120 + nodes.length * 24, y: 80 + nodes.length * 18 },
      data: {
        presetId: preset.id,
        type: preset.key,
        title: preset.name,
        fields: {},
      },
    };
    setNodes((current) => [...current, newNode]);
  };

  const updateSelectedNode = (patch: Partial<CanvasNodeData>) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId ? { ...node, data: { ...node.data, ...patch } } : node,
      ),
    );
  };

  const updateSelectedNodeField = (key: string, value: unknown) => {
    if (!selectedNodeId) return;
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNodeId
          ? { ...node, data: { ...node.data, fields: { ...(node.data.fields ?? {}), [key]: value } } }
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

  const deleteSelected = () => {
    if (selectedNodeId) {
      setNodes((current) => current.filter((node) => node.id !== selectedNodeId));
      setEdges((current) =>
        current.filter((edge) => edge.source !== selectedNodeId && edge.target !== selectedNodeId),
      );
      setSelectedNodeId(null);
      return;
    }

    if (selectedEdgeId) {
      setEdges((current) => current.filter((edge) => edge.id !== selectedEdgeId));
      setSelectedEdgeId(null);
    }
  };

  const save = async () => {
    setStatus('Saving...');
    setError('');
    try {
      // Снимаем preview-тамбнейл текущей схемы; ошибка генерации не должна срывать сохранение.
      const previewImage = await captureDiagramPreview(nodes);
      const saved = await saveDiagram({ ...diagram, previewImage });
      setDiagramMeta({
        id: saved.id,
        projectId: saved.projectId ?? diagramMeta.projectId,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      });
      setTitle(saved.title);
      setNodes(saved.nodes);
      setEdges(saved.edges.map((edge) => ({ ...edge, data: { ...edge.data, editable: true } })));
      setStatus('Saved');

      if (!diagramId && saved.id) {
        navigate(`/diagrams/editor/${saved.id}`, { replace: true });
      }
    } catch (caught) {
      setStatus('Not saved');
      setError(getFriendlyErrorMessage(caught));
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
          aria-label="Diagram title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="max-w-xs"
          disabled={!editable}
        />

        {access.workspaceName ? (
          <span className="text-muted-foreground hidden text-xs md:inline">
            {access.workspaceName} ·{' '}
            {diagramMeta.projectId ? (
              <Link
                to={`/main/projects/${diagramMeta.projectId}/diagrams`}
                className="hover:text-foreground underline-offset-2 hover:underline"
              >
                {access.projectName}
              </Link>
            ) : (
              access.projectName
            )}{' '}
            · {access.role}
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
            <Button variant="outline" size="sm" type="button" onClick={save}>
              <Save />
              Save
            </Button>
          ) : (
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <Lock className="size-3.5" />
              Read-only
            </span>
          )}
          {project && canCreateProject(access.role) ? (
            <Button
              variant="ghost"
              size="icon"
              type="button"
              aria-label="Project settings"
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

      <PresetsProvider value={presetsMap}>
      <div className="flex min-h-0 flex-1">
        {editable ? (
          <aside className="bg-sidebar flex w-56 shrink-0 flex-col gap-2 overflow-auto border-r p-3">
            <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
              Blocks
            </p>
            {presetsLoaded && !presetsError && presets.length > 0 ? (
              <div className="relative">
                <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
                <Input
                  value={paletteSearch}
                  onChange={(event) => setPaletteSearch(event.target.value)}
                  placeholder="Search..."
                  className="h-8 pl-8 text-sm"
                />
              </div>
            ) : null}

            {!presetsLoaded ? (
              <p className="text-muted-foreground px-1 text-xs">Loading blocks...</p>
            ) : presetsError ? (
              <p className="text-destructive px-1 text-xs">{presetsError}</p>
            ) : presets.length === 0 ? (
              <p className="text-muted-foreground px-1 text-xs">No blocks available</p>
            ) : paletteGroups.length === 0 ? (
              <p className="text-muted-foreground px-1 text-xs">No matches</p>
            ) : null}

            {paletteGroups.map((group) => (
              <div key={group.id} className="grid gap-1.5">
                <p className="text-muted-foreground px-1 font-mono text-[11px] font-medium tracking-wider uppercase">
                  {group.name}
                </p>
                {group.presets.map((preset) => {
                  const Icon = resolveBlockIcon(preset.icon);

                  return (
                    <Button
                      key={preset.id}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="justify-start"
                      onClick={() => addBlock(preset)}
                    >
                      <Icon />
                      {preset.name}
                    </Button>
                  );
                })}
              </div>
            ))}
          </aside>
        ) : null}

        <AtlasCanvas
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onSelectionChange={onSelectionChange}
          nodesDraggable={editable}
          nodesConnectable={editable}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          defaultEdgeOptions={{
            type: 'labeled',
            markerEnd: { type: MarkerType.ArrowClosed },
          }}
        />

        <aside className="w-72 shrink-0 overflow-auto border-l p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
              Properties
            </p>
            {editable && (selectedNode || selectedEdge) ? (
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={deleteSelected}
                aria-label="Delete selected"
                className="text-destructive hover:text-destructive"
              >
                <Trash2 />
              </Button>
            ) : null}
          </div>

          {selectedNode ? (
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="block-label">Block label</Label>
                <Input
                  id="block-label"
                  value={selectedNode.data.title}
                  onChange={(event) => updateSelectedNode({ title: event.target.value })}
                  disabled={!editable}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="block-note">Note</Label>
                <Input
                  id="block-note"
                  value={selectedNode.data.description ?? ''}
                  onChange={(event) => updateSelectedNode({ description: event.target.value })}
                  disabled={!editable}
                />
              </div>
              {selectedPreset ? (
                <BlockFieldsForm
                  fields={selectedPreset.fields}
                  values={selectedNode.data.fields ?? {}}
                  editable={editable}
                  onChange={updateSelectedNodeField}
                />
              ) : null}
            </div>
          ) : selectedEdge ? (
            <div className="grid gap-2">
              <Label htmlFor="arrow-label">Arrow label</Label>
              <Input
                id="arrow-label"
                value={(selectedEdge.data?.label ?? '').toString()}
                onChange={(event) => updateSelectedEdgeLabel(event.target.value)}
                disabled={!editable}
              />
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">Select a block or arrow.</p>
          )}
        </aside>
      </div>
      </PresetsProvider>
    </main>
  );
}
