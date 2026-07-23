// Подмодуль diagrams: Показывает дерево Layers и управляет выбором, именами, visibility, lock и reorder.

import {
  Box,
  Eye,
  EyeOff,
  Frame,
  GripVertical,
  Link2,
  Lock,
  StickyNote,
  Type,
  Unlock,
} from 'lucide-react';
import { useMemo, useState, type ComponentType, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import {
  nodeLayerLabel,
  sortEdgesForLayers,
  sortNodesForLayers,
  type LayerDropPosition,
} from '@/directions/diagrams/editor/lib/layerModel';

type LayerRowProps = {
  id: string;
  label: string;
  fallbackLabel: string;
  icon: ComponentType<{ className?: string }>;
  depth?: number;
  selected: boolean;
  hidden: boolean;
  locked: boolean;
  editable: boolean;
  renamable?: boolean;
  onSelect: () => void;
  onRename: (name: string) => void;
  onToggleHidden: () => void;
  onToggleLocked: () => void;
  onDragStart: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  dropPosition?: LayerDropPosition;
  onDragOver: (
    event: DragEvent<HTMLDivElement>,
    position: LayerDropPosition,
  ) => void;
  onDrop: (
    event: DragEvent<HTMLDivElement>,
    position: LayerDropPosition,
  ) => void;
};

function LayerRow({
  id,
  label,
  fallbackLabel,
  icon: Icon,
  depth = 0,
  selected,
  hidden,
  locked,
  editable,
  renamable = true,
  onSelect,
  onRename,
  onToggleHidden,
  onToggleLocked,
  onDragStart,
  onDragEnd,
  dropPosition,
  onDragOver,
  onDrop,
}: LayerRowProps) {
  const { t } = useTranslation('diagrams');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(label);

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next && next !== label) onRename(next);
    else setDraft(label);
  };

  return (
    <div
      data-layer-id={id}
      draggable={editable && !locked}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={(event) => {
        if (!editable || locked) return;
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        onDragOver(
          event,
          event.clientY < rect.top + rect.height / 2 ? 'before' : 'after',
        );
      }}
      onDrop={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        onDrop(
          event,
          event.clientY < rect.top + rect.height / 2 ? 'before' : 'after',
        );
      }}
      className={cn(
        'group relative flex min-w-0 items-center gap-1 rounded-md px-1 py-1 text-xs',
        selected ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/50',
        hidden && 'opacity-55',
        dropPosition === 'before' &&
          'before:bg-primary before:absolute before:inset-x-1 before:top-0 before:h-0.5 before:-translate-y-1/2 before:rounded-full',
        dropPosition === 'after' &&
          'after:bg-primary after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:translate-y-1/2 after:rounded-full',
      )}
      style={{ paddingLeft: `${4 + depth * 14}px` }}
    >
      <GripVertical
        className={cn(
          'text-muted-foreground size-3.5 shrink-0',
          editable && !locked ? 'cursor-grab' : 'opacity-30',
        )}
      />
      <Icon className="text-muted-foreground size-3.5 shrink-0" />
      {editing ? (
        <input
          autoFocus
          aria-label={t('editor.layerName')}
          className="bg-background ring-primary min-w-0 flex-1 rounded-sm px-1 py-0.5 outline-none ring-1"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit();
            if (event.key === 'Escape') {
              setDraft(label);
              setEditing(false);
            }
          }}
        />
      ) : (
        <button
          type="button"
          className="min-w-0 flex-1 truncate text-left"
          title={label || fallbackLabel}
          onClick={onSelect}
          onDoubleClick={() => {
            if (!editable || !renamable || locked) return;
            setDraft(label);
            setEditing(true);
          }}
        >
          {label || fallbackLabel}
        </button>
      )}
      <button
        type="button"
        disabled={!editable}
        aria-label={hidden ? t('editor.layerShow') : t('editor.layerHide')}
        title={hidden ? t('editor.layerShow') : t('editor.layerHide')}
        className="text-muted-foreground hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded disabled:opacity-30"
        onClick={onToggleHidden}
      >
        {hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      </button>
      <button
        type="button"
        disabled={!editable}
        aria-label={locked ? t('editor.layerUnlock') : t('editor.layerLock')}
        title={locked ? t('editor.layerUnlock') : t('editor.layerLock')}
        className="text-muted-foreground hover:text-foreground flex size-6 shrink-0 items-center justify-center rounded disabled:opacity-30"
        onClick={onToggleLocked}
      >
        {locked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
      </button>
    </div>
  );
}

const nodeIcon = (node: CanvasFlowNode) => {
  switch (node.type) {
    case 'frameNode':
      return Frame;
    case 'textNode':
      return Type;
    case 'stickyNode':
      return StickyNote;
    default:
      return Box;
  }
};

type LayersPanelProps = {
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  selectedNodeIds: string[];
  selectedEdgeIds: string[];
  editable: boolean;
  onSelectNode: (id: string) => void;
  onSelectEdge: (id: string) => void;
  onRenameNode: (id: string, name: string) => void;
  onRenameEdge: (id: string, name: string) => void;
  onToggleNodeHidden: (id: string) => void;
  onToggleNodeLocked: (id: string) => void;
  onToggleEdgeHidden: (id: string) => void;
  onToggleEdgeLocked: (id: string) => void;
  onReorderNode: (
    draggedId: string,
    targetId: string,
    position: LayerDropPosition,
  ) => void;
  onReorderEdge: (
    draggedId: string,
    targetId: string,
    position: LayerDropPosition,
  ) => void;
};

export function LayersPanel({
  nodes,
  edges,
  selectedNodeIds,
  selectedEdgeIds,
  editable,
  onSelectNode,
  onSelectEdge,
  onRenameNode,
  onRenameEdge,
  onToggleNodeHidden,
  onToggleNodeLocked,
  onToggleEdgeHidden,
  onToggleEdgeLocked,
  onReorderNode,
  onReorderEdge,
}: LayersPanelProps) {
  const { t } = useTranslation('diagrams');
  const [dragged, setDragged] = useState<{
    kind: 'node' | 'edge';
    id: string;
  } | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    kind: 'node' | 'edge';
    id: string;
    position: LayerDropPosition;
  } | null>(null);
  const topLevelNodes = useMemo(
    () => sortNodesForLayers(nodes.filter((node) => !node.parentId)),
    [nodes],
  );
  const childrenByParent = useMemo(() => {
    const result = new Map<string, CanvasFlowNode[]>();
    for (const node of nodes) {
      if (!node.parentId) continue;
      result.set(node.parentId, [...(result.get(node.parentId) ?? []), node]);
    }
    for (const [parentId, children] of result) {
      result.set(parentId, sortNodesForLayers(children));
    }
    return result;
  }, [nodes]);
  const orderedEdges = useMemo(() => sortEdgesForLayers(edges), [edges]);
  const nodesById = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes],
  );

  const renderNode = (node: CanvasFlowNode, depth = 0) => (
    <LayerRow
      key={node.id}
      id={node.id}
      label={nodeLayerLabel(node)}
      fallbackLabel={t('editor.layerUntitled')}
      icon={nodeIcon(node)}
      depth={depth}
      selected={selectedNodeIds.includes(node.id)}
      hidden={Boolean(node.hidden)}
      locked={Boolean(node.data.locked)}
      editable={editable}
      renamable={node.type !== 'shapeNode'}
      onSelect={() => onSelectNode(node.id)}
      onRename={(name) => onRenameNode(node.id, name)}
      onToggleHidden={() => onToggleNodeHidden(node.id)}
      onToggleLocked={() => onToggleNodeLocked(node.id)}
      onDragStart={(event) => {
        setDragged({ kind: 'node', id: node.id });
        event.dataTransfer.effectAllowed = 'move';
      }}
      onDragEnd={() => {
        setDragged(null);
        setDropTarget(null);
      }}
      dropPosition={
        dropTarget?.kind === 'node' && dropTarget.id === node.id
          ? dropTarget.position
          : undefined
      }
      onDragOver={(_event, position) => {
        if (dragged?.kind === 'node' && dragged.id !== node.id) {
          setDropTarget({ kind: 'node', id: node.id, position });
        }
      }}
      onDrop={(event, position) => {
        event.preventDefault();
        if (dragged?.kind === 'node' && dragged.id !== node.id) {
          onReorderNode(dragged.id, node.id, position);
        }
        setDragged(null);
        setDropTarget(null);
      }}
    />
  );

  return (
    <div className="grid gap-3">
      <div>
        <p className="text-muted-foreground mb-1.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
          {t('editor.layers')}
        </p>
        <div className="grid gap-0.5">
          {topLevelNodes.map((node) => (
            <div key={node.id}>
              {renderNode(node)}
              {(childrenByParent.get(node.id) ?? []).map((child) =>
                renderNode(child, 1),
              )}
            </div>
          ))}
          {nodes.length === 0 ? (
            <p className="text-muted-foreground px-1 py-2 text-xs">
              {t('editor.layersEmpty')}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <p className="text-muted-foreground mb-1.5 font-mono text-[10px] font-semibold tracking-wider uppercase">
          {t('editor.layerConnections')}
        </p>
        <div className="grid gap-0.5">
          {orderedEdges.map((edge) => {
            const source = nodesById.get(edge.source);
            const target = nodesById.get(edge.target);
            const fallback = `${source ? nodeLayerLabel(source) : edge.source} → ${target ? nodeLayerLabel(target) : edge.target}`;
            return (
              <LayerRow
                key={edge.id}
                id={edge.id}
                label={edge.data?.label ?? ''}
                fallbackLabel={fallback}
                icon={Link2}
                selected={selectedEdgeIds.includes(edge.id)}
                hidden={Boolean(edge.hidden)}
                locked={Boolean(edge.data?.locked)}
                editable={editable}
                onSelect={() => onSelectEdge(edge.id)}
                onRename={(name) => onRenameEdge(edge.id, name)}
                onToggleHidden={() => onToggleEdgeHidden(edge.id)}
                onToggleLocked={() => onToggleEdgeLocked(edge.id)}
                onDragStart={(event) => {
                  setDragged({ kind: 'edge', id: edge.id });
                  event.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => {
                  setDragged(null);
                  setDropTarget(null);
                }}
                dropPosition={
                  dropTarget?.kind === 'edge' && dropTarget.id === edge.id
                    ? dropTarget.position
                    : undefined
                }
                onDragOver={(_event, position) => {
                  if (dragged?.kind === 'edge' && dragged.id !== edge.id) {
                    setDropTarget({ kind: 'edge', id: edge.id, position });
                  }
                }}
                onDrop={(event, position) => {
                  event.preventDefault();
                  if (dragged?.kind === 'edge' && dragged.id !== edge.id) {
                    onReorderEdge(dragged.id, edge.id, position);
                  }
                  setDragged(null);
                  setDropTarget(null);
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
