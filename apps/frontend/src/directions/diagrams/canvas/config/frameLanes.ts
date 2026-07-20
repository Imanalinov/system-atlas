// Подмодуль diagrams: Нормализует размеры swimlanes и создаёт устойчивые lane-id.

import { newElementId } from '@/directions/diagrams/core/lib/id';
import type { CanvasFrameLane } from '@/directions/diagrams/core/model/editor';

export const MIN_FRAME_LANES = 2;
export const MIN_LANE_RATIO = 0.1;

export const normalizeFrameLanes = (
  lanes: CanvasFrameLane[],
): CanvasFrameLane[] => {
  const total = lanes.reduce((sum, lane) => sum + lane.ratio, 0);
  if (total <= 0) {
    const ratio = 1 / lanes.length;
    return lanes.map((lane) => ({ ...lane, ratio }));
  }
  return lanes.map((lane) => ({ ...lane, ratio: lane.ratio / total }));
};

export const createDefaultFrameLanes = (
  titles: [string, string],
): CanvasFrameLane[] => [
  { id: newElementId(), title: titles[0], ratio: 0.5 },
  { id: newElementId(), title: titles[1], ratio: 0.5 },
];

export const addFrameLane = (
  lanes: CanvasFrameLane[],
  title: string,
): CanvasFrameLane[] => {
  const nextRatio = 1 / (lanes.length + 1);
  return [
    ...lanes.map((lane) => ({
      ...lane,
      ratio: lane.ratio * (1 - nextRatio),
    })),
    { id: newElementId(), title, ratio: nextRatio },
  ];
};

export const removeFrameLane = (
  lanes: CanvasFrameLane[],
  laneId: string,
): CanvasFrameLane[] => {
  if (lanes.length <= MIN_FRAME_LANES) return lanes;
  return normalizeFrameLanes(lanes.filter((lane) => lane.id !== laneId));
};

export const resizeFrameLaneDivider = (
  lanes: CanvasFrameLane[],
  dividerIndex: number,
  deltaRatio: number,
): CanvasFrameLane[] => {
  const left = lanes[dividerIndex];
  const right = lanes[dividerIndex + 1];
  if (!left || !right) return lanes;

  const pairTotal = left.ratio + right.ratio;
  const nextLeft = Math.min(
    pairTotal - MIN_LANE_RATIO,
    Math.max(MIN_LANE_RATIO, left.ratio + deltaRatio),
  );
  return lanes.map((lane, index) =>
    index === dividerIndex
      ? { ...lane, ratio: nextLeft }
      : index === dividerIndex + 1
        ? { ...lane, ratio: pairTotal - nextLeft }
        : lane,
  );
};
