// Подмодуль diagrams: Отвечает за размер шрифта и выравнивание выбранного текста.

import { useTranslation } from 'react-i18next';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { DEFAULT_TEXT_FONT_SIZE } from '@/directions/diagrams/canvas/components/nodes/TextNode';
import type {
  CanvasFlowNode,
  CanvasTextData,
  TextAlign,
} from '@/directions/diagrams/core/model/editor';

type TextSectionProps = {
  node: Extract<CanvasFlowNode, { type?: 'textNode' }>;
  editable: boolean;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
  onUpdate: (patch: Partial<CanvasTextData>) => void;
};

export function TextSection({
  node,
  editable,
  onBeginEdit,
  onEndEdit,
  onUpdate,
}: TextSectionProps) {
  const { t } = useTranslation('diagrams');

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="text-font-size">{t('editor.textFontSize')}</Label>
        <Input
          id="text-font-size"
          type="number"
          min={8}
          max={96}
          value={node.data.fontSize ?? DEFAULT_TEXT_FONT_SIZE}
          onBlur={onEndEdit}
          onChange={(event) => {
            onBeginEdit(`node:${node.id}:fontSize`);
            onUpdate({
              fontSize: Number(event.target.value) || undefined,
            });
          }}
          disabled={!editable}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="text-align">{t('editor.textAlign')}</Label>
        <Select
          value={node.data.align ?? 'left'}
          onValueChange={(value) => {
            onBeginEdit(`node:${node.id}:align`);
            onUpdate({ align: value as TextAlign });
            onEndEdit();
          }}
          disabled={!editable}
        >
          <SelectTrigger id="text-align" className="w-full" size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="left">{t('editor.textAlignLeft')}</SelectItem>
            <SelectItem value="center">
              {t('editor.textAlignCenter')}
            </SelectItem>
            <SelectItem value="right">{t('editor.textAlignRight')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
