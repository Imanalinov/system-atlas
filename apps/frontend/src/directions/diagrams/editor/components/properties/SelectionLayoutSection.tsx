// Подмодуль diagrams: Отвечает за действия над группой выбранных элементов: раскладка, выравнивание, размеры.

import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import type {
  NodeAlignAction,
  NodeDistributeAxis,
  NodeEqualSize,
} from '@/directions/diagrams/editor/lib/nodeLayout';

type SelectionLayoutSectionProps = {
  editable: boolean;
  totalSelected: number;
  canAlignSelection: boolean;
  canDistributeSelection: boolean;
  canArrangeFlowSelection: boolean;
  onAlignSelected: (action: NodeAlignAction) => void;
  onDistributeSelected: (axis: NodeDistributeAxis) => void;
  onEqualizeSelected: (dimension: NodeEqualSize) => void;
  onArrangeSelectedFlow: () => void;
};

export function SelectionLayoutSection({
  editable,
  totalSelected,
  canAlignSelection,
  canDistributeSelection,
  canArrangeFlowSelection,
  onAlignSelected,
  onDistributeSelected,
  onEqualizeSelected,
  onArrangeSelectedFlow,
}: SelectionLayoutSectionProps) {
  const { t } = useTranslation('diagrams');

  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-sm">
        {t('editor.selectedCount', { count: totalSelected })}
      </p>
      <Button
        type="button"
        variant="default"
        size="sm"
        disabled={!editable || !canArrangeFlowSelection}
        onClick={onArrangeSelectedFlow}
      >
        {t('editor.arrangeFlow')}
      </Button>
      <div className="grid gap-2">
        <Label>{t('editor.layoutAlign')}</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['left', 'editor.alignLeft'],
              ['center', 'editor.alignCenter'],
              ['right', 'editor.alignRight'],
              ['top', 'editor.alignTop'],
              ['middle', 'editor.alignMiddle'],
              ['bottom', 'editor.alignBottom'],
            ] as const
          ).map(([action, label]) => (
            <Button
              key={action}
              type="button"
              variant="outline"
              size="sm"
              disabled={!editable || !canAlignSelection}
              onClick={() => onAlignSelected(action)}
              className="px-2 text-xs"
            >
              {t(label)}
            </Button>
          ))}
        </div>
      </div>
      <div className="grid gap-2">
        <Label>{t('editor.layoutDistribute')}</Label>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['horizontal', 'editor.distributeHorizontal'],
              ['vertical', 'editor.distributeVertical'],
            ] as const
          ).map(([axis, label]) => (
            <Button
              key={axis}
              type="button"
              variant="outline"
              size="sm"
              disabled={!editable || !canDistributeSelection}
              onClick={() => onDistributeSelected(axis)}
              className="px-2 text-xs"
            >
              {t(label)}
            </Button>
          ))}
        </div>
      </div>
      <div className="grid gap-2">
        <Label>{t('editor.layoutEqualSize')}</Label>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['width', 'editor.equalWidth'],
              ['height', 'editor.equalHeight'],
            ] as const
          ).map(([dimension, label]) => (
            <Button
              key={dimension}
              type="button"
              variant="outline"
              size="sm"
              disabled={!editable || !canAlignSelection}
              onClick={() => onEqualizeSelected(dimension)}
              className="px-2 text-xs"
            >
              {t(label)}
            </Button>
          ))}
        </div>
      </div>
      {!canAlignSelection ? (
        <p className="text-muted-foreground text-xs">
          {t('editor.layoutSameContainerHint')}
        </p>
      ) : null}
    </div>
  );
}
