// Подмодуль diagrams: Отвечает за область холста: React Flow, инструменты, плеер flow, подсказка и контекстное меню.

import { ConnectionMode, type ReactFlowInstance } from '@xyflow/react';
import type { MouseEvent as ReactMouseEvent, RefObject } from 'react';
import { AtlasCanvas } from '@/shared/canvas/AtlasCanvas';
import { AlignmentGuides } from '@/directions/diagrams/canvas/components/AlignmentGuides';
import { LabeledEdge } from '@/directions/diagrams/canvas/components/edges/LabeledEdge';
import { DiagramNode } from '@/directions/diagrams/canvas/components/nodes/DiagramNode';
import { FrameNode } from '@/directions/diagrams/canvas/components/nodes/FrameNode';
import { ShapeNode } from '@/directions/diagrams/canvas/components/nodes/ShapeNode';
import { StickyNode } from '@/directions/diagrams/canvas/components/nodes/StickyNode';
import { TextNode } from '@/directions/diagrams/canvas/components/nodes/TextNode';
import { SelectionBounds } from '@/directions/diagrams/canvas/components/SelectionBounds';
import {
  DIAGRAM_CANVAS_LAYER_STYLE,
  EDGE_Z_INDEX,
} from '@/directions/diagrams/canvas/config/elementLayers';
import {
  DEFAULT_MARKER_END,
  kindToMarker,
} from '@/directions/diagrams/core/model/edgeMarkers';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import type { BoardActions } from '@/directions/diagrams/editor/hooks/useBoardActions';
import { useCanvasContextMenu } from '@/directions/diagrams/editor/hooks/useCanvasContextMenu';
import { useCanvasElements } from '@/directions/diagrams/editor/hooks/useCanvasElements';
import { useConnectionGestures } from '@/directions/diagrams/editor/hooks/useConnectionGestures';
import type { FlowPlayback } from '@/directions/diagrams/editor/hooks/useFlowPlayback';
import { useNodeSnapping } from '@/directions/diagrams/editor/hooks/useNodeSnapping';
import { getToolCanvasProps } from '@/directions/diagrams/editor/lib/toolCanvasProps';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import type { AddPanelTab } from './AddPanel';
import { CanvasContextMenuOverlay } from './CanvasContextMenuOverlay';
import { EditorOnboarding } from './EditorOnboarding';
import { FlowPanel } from './FlowPanel';
import { Toolbar } from './Toolbar';

const nodeTypes = {
  diagramNode: DiagramNode,
  textNode: TextNode,
  stickyNode: StickyNode,
  shapeNode: ShapeNode,
  frameNode: FrameNode,
};
const edgeTypes = { labeled: LabeledEdge };
const SNAP_GRID: [number, number] = [16, 16];

type EditorCanvasProps = {
  board: BoardActions;
  playback: FlowPlayback;
  editable: boolean;
  rfInstance: RefObject<ReactFlowInstance<
    CanvasFlowNode,
    CanvasFlowEdge
  > | null>;
  canvasViewportRef: RefObject<HTMLDivElement | null>;
  showOnboarding: boolean;
  onCompleteOnboarding: () => void;
  onOpenAddPanel: (tab: AddPanelTab) => void;
};

export function EditorCanvas({
  board,
  playback,
  editable,
  rfInstance,
  canvasViewportRef,
  showOnboarding,
  onCompleteOnboarding,
  onOpenAddPanel,
}: EditorCanvasProps) {
  const tool = useEditorStore((state) => state.tool);
  const setTool = useEditorStore((state) => state.setTool);
  const storeOnNodesChange = useEditorStore((state) => state.onNodesChange);
  const onEdgesChange = useEditorStore((state) => state.onEdgesChange);
  const { guides, onNodesChange } = useNodeSnapping(
    storeOnNodesChange,
    editable && tool === 'select',
  );
  const {
    reconnectingEdge,
    handleConnectEnd,
    handleReconnectStart,
    handleReconnectEnd,
  } = useConnectionGestures({
    board,
    editable,
    rfInstance,
  });
  const { layeredNodes, themedEdges, isPlaybackActive } = useCanvasElements({
    nodes: board.nodes,
    edges: board.edges,
    playback,
    reconnectingEdge,
    rfInstance,
  });
  const {
    canvasContextMenu,
    contextMenuNode,
    contextMenuEdge,
    closeContextMenu,
    openNodeContextMenu,
    openEdgeContextMenu,
    deleteContextTarget,
    duplicateContextNode,
    swapContextEdge,
  } = useCanvasContextMenu(board, editable);

  const hasFlowSteps = board.edges.some(
    (edge) => typeof edge.data?.flowOrder === 'number',
  );

  const handlePaneClick = (event: ReactMouseEvent) => {
    closeContextMenu();
    if (!editable || (tool !== 'text' && tool !== 'sticky' && tool !== 'frame'))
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

  return (
    <div ref={canvasViewportRef} className="relative flex min-w-0 flex-1">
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
        onReconnectStart={handleReconnectStart}
        onReconnectEnd={handleReconnectEnd}
        edgesReconnectable={editable}
        // XYFlow сдвигает updater от endpoint на reconnectRadius. Нулевое значение
        // оставляет центр на точке линии, а видимый hit-area задаётся CSS через r.
        reconnectRadius={0}
        connectionRadius={40}
        onSelectionChange={board.onSelectionChange}
        onNodeContextMenu={openNodeContextMenu}
        onNodeDragStop={(_event, node) => board.reparentNodeAfterDrag(node.id)}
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
        {...getToolCanvasProps(tool, editable)}
      >
        <AlignmentGuides guides={guides} />
        <SelectionBounds
          nodeIds={isPlaybackActive ? [] : board.selectedNodeIds}
        />
      </AtlasCanvas>
      {hasFlowSteps ? (
        <FlowPanel
          edges={board.edges}
          playbackStatus={playback.status}
          activePlaybackEdgeId={playback.activeEdgeId}
          onTogglePlayback={playback.toggle}
          onStopPlayback={playback.stop}
          onPreviousPlaybackStep={playback.previous}
          onNextPlaybackStep={playback.next}
          onChoosePlaybackBranch={playback.chooseBranch}
        />
      ) : null}
      {showOnboarding ? (
        <EditorOnboarding
          onUseTemplate={() => onOpenAddPanel('templates')}
          onAddBlock={() => onOpenAddPanel('blocks')}
          onStartBlank={onCompleteOnboarding}
        />
      ) : null}
      {editable ? <Toolbar tool={tool} onToolChange={setTool} /> : null}
      {editable && canvasContextMenu ? (
        <CanvasContextMenuOverlay
          menu={canvasContextMenu}
          node={contextMenuNode}
          edge={contextMenuEdge}
          onDuplicateNode={duplicateContextNode}
          onSwapEdgeDirection={swapContextEdge}
          onDelete={deleteContextTarget}
          onClose={closeContextMenu}
        />
      ) : null}
    </div>
  );
}
