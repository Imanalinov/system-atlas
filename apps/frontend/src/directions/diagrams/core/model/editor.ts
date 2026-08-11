// Описывает канонические типы состояния и элементов диаграммы.

import type { Edge, Node } from '@xyflow/react';

export type {
  DiagramDetail,
  DiagramPublication,
  PublicDiagramDetail,
} from '../api/contracts';

export type CanvasLayerData = {
  layerOrder?: number;
  locked?: boolean;
};

// Каноничная генеричная таксономия типов блоков (вместо payment-видов).
export type DiagramNodeKind =
  | 'service'
  | 'database'
  | 'external'
  | 'component'
  | 'queue'
  | 'actor';

// Инструмент редактора-доски (см. backlog #18): connector остаётся handle-based без отдельного режима.
export type EditorTool =
  | 'select'
  | 'hand'
  | 'text'
  | 'sticky'
  | 'frame'
  | 'connector';

export type CanvasNodeData = Record<string, unknown> &
  CanvasLayerData & {
    // Ссылка на пресет блока; иконка/акцент/поля резолвятся из пресета live по presetId.
    presetId?: string;
    // Public view получает только safe visual snapshot без приватной схемы пресета.
    presetIcon?: string;
    presetAccent?: string;
    // Ключ пресета (denormalized) — фолбэк, если пресет не найден.
    type: string;
    title: string;
    description?: string;
    // Значения кастомных полей пресета: { fieldKey: value } (заполняется в P3).
    fields?: Record<string, unknown>;
  };

// Блок-нода (пресетная) — основной тип. Текст-нода — отдельный nodeType (см. backlog #18, шаг 4).
export type CanvasBlockNode = Node<CanvasNodeData, 'diagramNode'>;

export type TextAlign = 'left' | 'center' | 'right';

// Данные текст-элемента доски. Хранятся в DiagramNode.metadata (kind='text'), без миграции.
export type CanvasTextData = Record<string, unknown> &
  CanvasLayerData & {
    text: string;
    fontSize?: number;
    align?: TextAlign;
  };

export type CanvasTextNode = Node<CanvasTextData, 'textNode'>;

// Цвет стикера — ключ из курируемой палитры (см. components/StickyNode.tsx).
export type StickyColor = 'yellow' | 'green' | 'blue' | 'pink' | 'gray';

// Данные стикер-элемента доски. Хранятся в DiagramNode.metadata (kind='sticky'), без миграции.
export type CanvasStickyData = Record<string, unknown> &
  CanvasLayerData & {
    text: string;
    color?: StickyColor;
  };

export type CanvasStickyNode = Node<CanvasStickyData, 'stickyNode'>;

// Frame — фоновый контейнер для визуального разделения зон диаграммы.
export type FrameColor = 'gray' | 'blue' | 'green' | 'amber' | 'violet';
export type FrameLayout = 'free' | 'horizontal' | 'vertical';

export type CanvasFrameLane = {
  id: string;
  title: string;
  ratio: number;
};

export type CanvasFrameData = Record<string, unknown> &
  CanvasLayerData & {
    title: string;
    color?: FrameColor;
    layout?: FrameLayout;
    lanes?: CanvasFrameLane[];
  };

export type CanvasFrameNode = Node<CanvasFrameData, 'frameNode'>;

// Геометрические фигуры доски (#18 шаг 6). Цвет переиспользует палитру стикеров (StickyColor).
export type ShapeKind = 'rectangle' | 'ellipse' | 'diamond' | 'arrow';

// Данные shape-элемента доски. Хранятся в DiagramNode.metadata (kind='shape'), без миграции.
export type CanvasShapeData = Record<string, unknown> &
  CanvasLayerData & {
    shape: ShapeKind;
    color?: StickyColor;
  };

export type CanvasShapeNode = Node<CanvasShapeData, 'shapeNode'>;

// Каноничная нода доски — дискриминированное объединение по nodeType.
export type CanvasFlowNode =
  | CanvasBlockNode
  | CanvasTextNode
  | CanvasStickyNode
  | CanvasFrameNode
  | CanvasShapeNode;

// Точка перегиба связи в координатах полотна (flow coordinates).
export type CanvasEdgePoint = {
  x: number;
  y: number;
};

// Стиль линии связи; solid — дефолт, хранится только 'dashed'.
export type EdgeLineStyle = 'solid' | 'dashed';

// Ключ цвета линии из курируемой палитры (см. presets/edgeColors.ts);
// отсутствие ключа — дефолтный цвет линии из темы React Flow.
export type EdgeColor = 'blue' | 'green' | 'amber' | 'red' | 'violet';

// Подписанный вариант продолжения Flow; targetEdgeId указывает на стабильный id следующего шага.
export type CanvasFlowBranch = {
  id: string;
  label: string;
  targetEdgeId: string;
};

export type CanvasEdgeData = CanvasLayerData & {
  label?: string;
  // Одноразовый UI-флаг: новая связь сразу открывает инлайн-ввод подписи.
  // В backend metadata не сохраняется.
  startLabelEditing?: boolean;
  // Позиция подписи вдоль линии: 0 — у source, 1 — у target, по умолчанию 0.5.
  labelPosition?: number;
  // Авто-привязка конца («магнит»): сторона выбирается по взаимному положению блоков.
  // false/отсутствие — конец зафиксирован на стороне из edge.sourceHandle/targetHandle.
  sourceAuto?: boolean;
  targetAuto?: boolean;
  // Точки перегиба (углы) линии: при наличии связь рисуется ломаной через них.
  waypoints?: CanvasEdgePoint[];
  // Стиль линии: пунктир и цвет из курируемой палитры (отсутствие = дефолты темы).
  lineStyle?: EdgeLineStyle;
  color?: EdgeColor;
  // Необязательный шаг progressive flow: связь входит во flow только при наличии flowOrder.
  flowOrder?: number;
  flowTitle?: string;
  flowDescription?: string;
  flowQuestion?: string;
  flowBranches?: CanvasFlowBranch[];
  // Производное UI-состояние playback; в editor store и backend metadata не сохраняется.
  playbackState?: 'active' | 'candidate' | 'dimmed';
  // Можно ли таскать подпись (false в read-only режиме).
  editable?: boolean;
};

// Стороны привязки (edge.sourceHandle/targetHandle) и маркеры (edge.markerStart/markerEnd)
// живут на самом объекте Edge React Flow, а не в data; см. utils/edgeMarkers.ts.

export type CanvasFlowEdge = Edge<CanvasEdgeData, 'labeled'>;

// In-memory модель диаграммы в редакторе (после маппинга из backend DiagramDetail).
export type EditorDiagram = {
  id?: string;
  projectId?: string;
  title: string;
  nodes: CanvasFlowNode[];
  edges: CanvasFlowEdge[];
  // Снапшот-тамбнейл (data URL PNG); генерируется при сохранении для preview карточки проекта.
  previewImage?: string | null;
  createdAt?: string;
  updatedAt?: string;
  publicationStatus?: 'DRAFT' | 'PUBLISHED';
  publicId?: string | null;
  publishedAt?: string | null;
  publicShowTitle?: boolean;
  publicAllowPanZoom?: boolean;
  viewCount?: number;
  lastViewedAt?: string | null;
};
