// Подмодуль diagrams: Отвечает за отображение геометрической фигуры доски (#18 шаг 6): прямоугольник/эллипс/ромб/стрелка.
// Рендер через SVG (preserveAspectRatio=none + non-scaling-stroke), цвет обводки — из палитры фигур.

import { NodeResizer, type NodeProps } from '@xyflow/react';
import { cn } from '@/shared/lib/utils';
import type { CanvasShapeNode } from '@/directions/diagrams/core/model/editor';
import { useCanvasEditable } from '@/directions/diagrams/canvas/context/editableContext';
import {
  DEFAULT_SHAPE_COLOR,
  SHAPE_STROKE,
} from '@/directions/diagrams/canvas/config/shapes';
import { SHAPE_MIN_SIZE } from '@/directions/diagrams/canvas/config/nodeGeometry';

// Геометрия каждой фигуры в координатах viewBox 0..100 (масштабируется под размер ноды).
function ShapeGeometry({ shape }: { shape: CanvasShapeNode['data']['shape'] }) {
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    vectorEffect: 'non-scaling-stroke',
  } as const;

  switch (shape) {
    case 'ellipse':
      return <ellipse cx={50} cy={50} rx={48} ry={48} {...stroke} />;
    case 'diamond':
      return <polygon points="50,2 98,50 50,98 2,50" {...stroke} />;
    case 'arrow':
      return (
        <>
          <line x1={4} y1={50} x2={88} y2={50} {...stroke} />
          <polygon points="84,40 99,50 84,60" {...stroke} fill="currentColor" />
        </>
      );
    case 'rectangle':
    default:
      return <rect x={2} y={2} width={96} height={96} rx={4} {...stroke} />;
  }
}

export function ShapeNode({ data, selected }: NodeProps<CanvasShapeNode>) {
  const editable = useCanvasEditable() && !data.locked;
  const colorClass = SHAPE_STROKE[data.color ?? DEFAULT_SHAPE_COLOR];

  return (
    <div
      className={cn(
        'size-full',
        colorClass,
        selected && 'rounded-sm ring-2 ring-primary',
      )}
    >
      <NodeResizer
        isVisible={editable && selected}
        minWidth={SHAPE_MIN_SIZE}
        minHeight={SHAPE_MIN_SIZE}
        lineClassName="!border-primary"
        handleClassName="!size-2 !rounded-sm !border-background !bg-primary"
      />
      <svg
        className="size-full overflow-visible"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <ShapeGeometry shape={data.shape} />
      </svg>
    </div>
  );
}
