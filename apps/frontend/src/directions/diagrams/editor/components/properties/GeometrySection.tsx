// Подмодуль diagrams: Отвечает за положение и размер выбранного элемента.

import { useTranslation } from 'react-i18next';
import { Label } from '@/shared/ui/label';
import {
  nodeMinimumSize,
  type NodeGeometryPatch,
} from '@/directions/diagrams/canvas/config/nodeGeometry';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';
import { GeometryInput } from './GeometryInput';

type GeometrySectionProps = {
  node: CanvasFlowNode;
  editable: boolean;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
  onUpdateGeometry: (patch: NodeGeometryPatch) => void;
};

export function GeometrySection({
  node,
  editable,
  onBeginEdit,
  onEndEdit,
  onUpdateGeometry,
}: GeometrySectionProps) {
  const { t } = useTranslation('diagrams');
  const minimumSize = nodeMinimumSize(node);
  const selectedWidth =
    node.width ??
    (node.measured?.width === undefined
      ? undefined
      : Math.round(node.measured.width));
  const selectedHeight =
    node.height ??
    (node.measured?.height === undefined
      ? undefined
      : Math.round(node.measured.height));

  return (
    <div className="mb-4 grid gap-2 border-b pb-4">
      <Label>{t('editor.geometry')}</Label>
      <div className="grid grid-cols-2 gap-2">
        <GeometryInput
          label="X"
          value={node.position.x}
          disabled={!editable}
          onBegin={() => onBeginEdit(`node:${node.id}:x`)}
          onChange={(x) => onUpdateGeometry({ x })}
          onEnd={onEndEdit}
        />
        <GeometryInput
          label="Y"
          value={node.position.y}
          disabled={!editable}
          onBegin={() => onBeginEdit(`node:${node.id}:y`)}
          onChange={(y) => onUpdateGeometry({ y })}
          onEnd={onEndEdit}
        />
        {minimumSize ? (
          <>
            <GeometryInput
              label={t('editor.widthShort')}
              value={selectedWidth}
              min={minimumSize.width}
              disabled={!editable}
              onBegin={() => onBeginEdit(`node:${node.id}:width`)}
              onChange={(width) => onUpdateGeometry({ width })}
              onEnd={onEndEdit}
            />
            <GeometryInput
              label={t('editor.heightShort')}
              value={selectedHeight}
              min={minimumSize.height}
              disabled={!editable}
              onBegin={() => onBeginEdit(`node:${node.id}:height`)}
              onChange={(height) => onUpdateGeometry({ height })}
              onEnd={onEndEdit}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
