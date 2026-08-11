// Подмодуль diagrams: Загружает system patterns и создаёт из pattern независимые canvas-элементы с новыми UUID.
import { apiRequest } from '@/shared/api/http';
import { fromPublicDetail } from '@/directions/diagrams/core/model/diagramMapper';
import { newElementId } from '@/directions/diagrams/core/lib/id';
import type {
  CanvasEdgePoint,
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';
import type { DiagramPattern } from '@/directions/diagrams/patterns/model/types';

export const getDiagramPatterns = () =>
  apiRequest<DiagramPattern[]>('/diagram-patterns');

const translateMetadata = (
  metadata: Record<string, unknown> | undefined,
  offset: { x: number; y: number },
  edgeIds: Map<string, string>,
) => {
  if (!metadata) return metadata;

  const translated: Record<string, unknown> = { ...metadata };

  if (Array.isArray(metadata.waypoints)) {
    translated.waypoints = metadata.waypoints.map((point) => {
      const value = point as CanvasEdgePoint;
      return {
        x: value.x + offset.x,
        y: value.y + offset.y,
      };
    });
  }

  if (Array.isArray(metadata.flowBranches)) {
    translated.flowBranches = metadata.flowBranches.map((branch) => {
      const value = branch as Record<string, unknown>;
      const targetEdgeId =
        typeof value.targetEdgeId === 'string'
          ? edgeIds.get(value.targetEdgeId)
          : undefined;
      return {
        ...value,
        ...(targetEdgeId ? { targetEdgeId } : {}),
      };
    });
  }

  return translated;
};

export const instantiateDiagramPattern = (
  pattern: DiagramPattern,
  center: { x: number; y: number },
): { nodes: CanvasFlowNode[]; edges: CanvasFlowEdge[] } => {
  const xs = pattern.nodes.map((node) => node.positionX);
  const ys = pattern.nodes.map((node) => node.positionY);
  const patternCenter = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  const offset = {
    x: center.x - patternCenter.x,
    y: center.y - patternCenter.y,
  };
  const nodeIds = new Map(
    pattern.nodes.map((node) => [node.key, newElementId()]),
  );
  const edgeIds = new Map(
    pattern.edges.map((edge) => [edge.key, newElementId()]),
  );
  const diagram = fromPublicDetail({
    name: pattern.name,
    showTitle: true,
    allowPanZoom: true,
    nodes: pattern.nodes.map((node) => ({
      id: nodeIds.get(node.key) as string,
      presetId: node.presetId,
      type: node.type,
      title: node.title,
      description: node.description,
      positionX: node.positionX + offset.x,
      positionY: node.positionY + offset.y,
      metadata: node.metadata,
    })),
    edges: pattern.edges.map((edge) => ({
      id: edgeIds.get(edge.key) as string,
      sourceNodeId: nodeIds.get(edge.source) as string,
      targetNodeId: nodeIds.get(edge.target) as string,
      label: edge.label,
      metadata: translateMetadata(edge.metadata, offset, edgeIds),
    })),
  });

  return {
    nodes: diagram.nodes.map((node) => ({ ...node, selected: true })),
    edges: diagram.edges.map((edge) => ({
      ...edge,
      selected: false,
      data: { ...edge.data, editable: true },
    })),
  };
};
