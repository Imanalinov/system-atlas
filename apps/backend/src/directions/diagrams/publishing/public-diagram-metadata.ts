// Подмодуль diagrams: Формирует вложенный allowlist metadata для публичного view диаграммы.
const NODE_KINDS = new Set(['text', 'sticky', 'shape', 'frame']);
const TEXT_ALIGNS = new Set(['left', 'center', 'right']);
const STICKY_COLORS = new Set(['yellow', 'green', 'blue', 'pink', 'gray']);
const FRAME_COLORS = new Set(['gray', 'blue', 'green', 'amber', 'violet']);
const FRAME_LAYOUTS = new Set(['free', 'horizontal', 'vertical']);
const SHAPE_KINDS = new Set(['rectangle', 'ellipse', 'diamond', 'arrow']);
const EDGE_SIDES = new Set(['top', 'right', 'bottom', 'left']);
const EDGE_MARKERS = new Set(['none', 'arrow', 'arrowclosed']);
const EDGE_COLORS = new Set(['blue', 'green', 'amber', 'red', 'violet']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const assignString = (
  target: Record<string, unknown>,
  source: Record<string, unknown>,
  key: string,
) => {
  if (typeof source[key] === 'string') target[key] = source[key];
};

const assignNumber = (
  target: Record<string, unknown>,
  source: Record<string, unknown>,
  key: string,
) => {
  if (isFiniteNumber(source[key])) target[key] = source[key];
};

const assignEnum = (
  target: Record<string, unknown>,
  source: Record<string, unknown>,
  key: string,
  allowed: Set<string>,
) => {
  const value = source[key];
  if (typeof value === 'string' && allowed.has(value)) target[key] = value;
};

const toNullableMetadata = (metadata: Record<string, unknown>) =>
  Object.keys(metadata).length > 0 ? metadata : null;

export function toPublicNodeMetadata(value: unknown) {
  if (!isRecord(value)) return null;

  const metadata: Record<string, unknown> = {};
  assignNumber(metadata, value, 'layerOrder');
  assignEnum(metadata, value, 'kind', NODE_KINDS);
  assignString(metadata, value, 'parentId');
  assignString(metadata, value, 'text');
  assignNumber(metadata, value, 'fontSize');
  assignEnum(metadata, value, 'align', TEXT_ALIGNS);
  assignEnum(
    metadata,
    value,
    'color',
    value.kind === 'frame' ? FRAME_COLORS : STICKY_COLORS,
  );
  assignNumber(metadata, value, 'width');
  assignNumber(metadata, value, 'height');
  assignEnum(metadata, value, 'layout', FRAME_LAYOUTS);
  if (Array.isArray(value.lanes)) {
    const lanes = value.lanes
      .slice(0, 20)
      .filter(isRecord)
      .filter(
        (lane) =>
          typeof lane.id === 'string' &&
          typeof lane.title === 'string' &&
          isFiniteNumber(lane.ratio) &&
          lane.ratio > 0,
      )
      .map((lane) => ({
        id: lane.id,
        title: lane.title,
        ratio: lane.ratio,
      }));
    if (lanes.length >= 2) metadata.lanes = lanes;
  }
  assignEnum(metadata, value, 'shape', SHAPE_KINDS);
  if (isRecord(value.fields)) metadata.fields = value.fields;

  return toNullableMetadata(metadata);
}

export function toPublicEdgeMetadata(value: unknown) {
  if (!isRecord(value)) return null;

  const metadata: Record<string, unknown> = {};
  assignNumber(metadata, value, 'layerOrder');
  assignNumber(metadata, value, 'labelPosition');
  assignNumber(metadata, value, 'flowOrder');
  assignString(metadata, value, 'flowTitle');
  assignString(metadata, value, 'flowDescription');
  assignString(metadata, value, 'flowQuestion');
  assignEnum(metadata, value, 'sourceHandle', EDGE_SIDES);
  assignEnum(metadata, value, 'targetHandle', EDGE_SIDES);
  assignEnum(metadata, value, 'markerStart', EDGE_MARKERS);
  assignEnum(metadata, value, 'markerEnd', EDGE_MARKERS);
  if (value.sourceAuto === true) metadata.sourceAuto = true;
  if (value.targetAuto === true) metadata.targetAuto = true;
  if (value.lineStyle === 'dashed') metadata.lineStyle = 'dashed';
  assignEnum(metadata, value, 'color', EDGE_COLORS);

  if (Array.isArray(value.flowBranches)) {
    const branches = value.flowBranches
      .slice(0, 20)
      .filter(isRecord)
      .filter(
        (branch) =>
          typeof branch.id === 'string' &&
          typeof branch.label === 'string' &&
          typeof branch.targetEdgeId === 'string',
      )
      .map((branch) => ({
        id: branch.id,
        label: branch.label,
        targetEdgeId: branch.targetEdgeId,
      }));
    if (branches.length >= 2) metadata.flowBranches = branches;
  }

  if (Array.isArray(value.waypoints)) {
    const waypoints = value.waypoints
      .filter(isRecord)
      .filter((point) => isFiniteNumber(point.x) && isFiniteNumber(point.y))
      .map((point) => ({ x: point.x, y: point.y }));
    if (waypoints.length > 0) metadata.waypoints = waypoints;
  }

  return toNullableMetadata(metadata);
}
