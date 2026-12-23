// Подмодуль diagrams: Отвечает за подпись, стиль линии, цвет и направление выбранной связи.

import { ArrowLeftRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { useTheme } from '@/shared/ui/theme-provider';
import {
  EDGE_COLOR_KEYS,
  resolveEdgeColor,
} from '@/directions/diagrams/canvas/config/edgeColors';
import type {
  CanvasEdgeData,
  CanvasFlowEdge,
} from '@/directions/diagrams/core/model/editor';
import { EdgeAdvancedSection } from './EdgeAdvancedSection';

type EdgeSectionProps = {
  edge: CanvasFlowEdge;
  editable: boolean;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
  onUpdateLabel: (label: string) => void;
  onPatch: (patch: Partial<CanvasFlowEdge>) => void;
  onPatchData: (patch: Partial<CanvasEdgeData>) => void;
  onSwapDirection: () => void;
  onSetAutoAttach: (enabled: boolean) => void;
};

export function EdgeSection({
  edge,
  editable,
  onBeginEdit,
  onEndEdit,
  onUpdateLabel,
  onPatch,
  onPatchData,
  onSwapDirection,
  onSetAutoAttach,
}: EdgeSectionProps) {
  const { t } = useTranslation('diagrams');
  // Свотчи цвета линии показываются конкретным цветом текущей темы.
  const { resolvedTheme } = useTheme();

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="arrow-label">{t('editor.arrowLabel')}</Label>
        <Input
          id="arrow-label"
          value={(edge.data?.label ?? '').toString()}
          onBlur={onEndEdit}
          onChange={(event) => {
            onBeginEdit(`edge:${edge.id}:label`);
            onUpdateLabel(event.target.value);
          }}
          disabled={!editable}
        />
      </div>

      {/* Стиль линии: сплошная/пунктир и цвет из курируемой палитры. */}
      <div className="grid gap-2">
        <Label>{t('editor.lineStyle')}</Label>
        <Select
          value={edge.data?.lineStyle ?? 'solid'}
          onValueChange={(value) =>
            onPatchData({
              lineStyle: value === 'dashed' ? 'dashed' : undefined,
            })
          }
          disabled={!editable}
        >
          <SelectTrigger className="w-full" size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="solid">{t('editor.lineSolid')}</SelectItem>
            <SelectItem value="dashed">{t('editor.lineDashed')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>{t('editor.lineColor')}</Label>
        <div className="flex flex-wrap gap-2">
          {/* Первый свотч — дефолтный цвет линии из темы (токен отсутствует). */}
          {[undefined, ...EDGE_COLOR_KEYS].map((color) => {
            const active = edge.data?.color === color;

            return (
              <button
                key={color ?? 'default'}
                type="button"
                disabled={!editable}
                onClick={() => onPatchData({ color })}
                aria-label={color ?? 'default'}
                aria-pressed={active}
                className={cn(
                  'size-7 rounded-md border transition-transform',
                  !color && 'bg-muted-foreground/40',
                  active ? 'ring-primary scale-110 ring-2' : 'hover:scale-105',
                )}
                style={
                  color
                    ? {
                        backgroundColor: resolveEdgeColor(color, resolvedTheme),
                      }
                    : undefined
                }
              />
            );
          })}
        </div>
      </div>

      {editable ? (
        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={onSwapDirection}
        >
          <ArrowLeftRight />
          {t('editor.swapDirection')}
        </Button>
      ) : null}

      {/* Редко используемая геометрия и маркеры не конкурируют с базовыми действиями. */}
      <EdgeAdvancedSection
        edge={edge}
        editable={editable}
        onPatch={onPatch}
        onSetAutoAttach={onSetAutoAttach}
      />
    </div>
  );
}
