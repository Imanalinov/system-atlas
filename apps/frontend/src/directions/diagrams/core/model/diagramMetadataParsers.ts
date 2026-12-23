// Проверяет значения metadata из backend: неизвестные или повреждённые данные заменяются дефолтом.

import type {
  CanvasEdgePoint,
  CanvasFlowBranch,
  CanvasFrameLane,
  FrameLayout,
} from '@/directions/diagrams/core/model/editor';
import {
  EDGE_MARKER_KINDS,
  EDGE_SIDES,
  type EdgeMarkerKind,
  type EdgeSide,
} from './edgeMarkers';

// Валидирует значение стороны привязки из metadata (с фолбэком на дефолт).
export const toSide = (value: unknown, fallback: EdgeSide): EdgeSide =>
  EDGE_SIDES.includes(value as EdgeSide) ? (value as EdgeSide) : fallback;

// Валидирует токен маркера из metadata (с фолбэком на дефолт).
export const toMarkerKind = (
  value: unknown,
  fallback: EdgeMarkerKind,
): EdgeMarkerKind =>
  EDGE_MARKER_KINDS.includes(value as EdgeMarkerKind)
    ? (value as EdgeMarkerKind)
    : fallback;

// Валидирует точки перегиба связи из metadata: массив { x: number, y: number }.
export const toWaypoints = (value: unknown): CanvasEdgePoint[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const points = value
    .filter(
      (point): point is CanvasEdgePoint =>
        Boolean(point) &&
        typeof (point as CanvasEdgePoint).x === 'number' &&
        typeof (point as CanvasEdgePoint).y === 'number',
    )
    .map((point) => ({ x: point.x, y: point.y }));
  return points.length > 0 ? points : undefined;
};

export const FRAME_LAYOUTS: FrameLayout[] = ['free', 'horizontal', 'vertical'];

export const toLayerOrder = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

// Развилка хранит только человекочитаемые подписи и ссылки на стабильные edge ids.
export const toFlowBranches = (
  value: unknown,
): CanvasFlowBranch[] | undefined => {
  if (!Array.isArray(value)) return undefined;

  const seenIds = new Set<string>();
  const branches = value
    .filter(
      (branch): branch is Record<string, unknown> =>
        Boolean(branch) && typeof branch === 'object' && !Array.isArray(branch),
    )
    .filter((branch) => {
      const id = branch.id;
      if (
        typeof id !== 'string' ||
        seenIds.has(id) ||
        typeof branch.label !== 'string' ||
        typeof branch.targetEdgeId !== 'string'
      ) {
        return false;
      }
      seenIds.add(id);
      return true;
    })
    .map((branch) => ({
      id: branch.id as string,
      label: (branch.label as string).trim(),
      targetEdgeId: branch.targetEdgeId as string,
    }));

  return branches.length >= 2 ? branches : undefined;
};

export const toFrameLanes = (value: unknown): CanvasFrameLane[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const lanes = value
    .filter(
      (lane): lane is CanvasFrameLane =>
        Boolean(lane) &&
        typeof (lane as CanvasFrameLane).id === 'string' &&
        typeof (lane as CanvasFrameLane).title === 'string' &&
        typeof (lane as CanvasFrameLane).ratio === 'number' &&
        Number.isFinite((lane as CanvasFrameLane).ratio) &&
        (lane as CanvasFrameLane).ratio > 0,
    )
    .map((lane) => ({
      id: lane.id,
      title: lane.title,
      ratio: lane.ratio,
    }));
  if (lanes.length < 2) return undefined;
  const total = lanes.reduce((sum, lane) => sum + lane.ratio, 0);
  return lanes.map((lane) => ({ ...lane, ratio: lane.ratio / total }));
};
