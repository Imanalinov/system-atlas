// Подмодуль diagrams: Отвечает за название, заметку и поля пресета выбранного блока.

import { useTranslation } from 'react-i18next';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { BlockFieldsForm } from '@/directions/diagrams/block-presets/components/BlockFieldsForm';
import type { BlockPreset } from '@/directions/diagrams/block-presets/model/types';
import type {
  CanvasFlowNode,
  CanvasNodeData,
} from '@/directions/diagrams/core/model/editor';

type BlockSectionProps = {
  node: Extract<CanvasFlowNode, { type?: 'diagramNode' }>;
  preset?: BlockPreset;
  editable: boolean;
  onBeginEdit: (key: string) => void;
  onEndEdit: () => void;
  onUpdate: (patch: Partial<CanvasNodeData>) => void;
  onUpdateField: (key: string, value: unknown) => void;
};

export function BlockSection({
  node,
  preset,
  editable,
  onBeginEdit,
  onEndEdit,
  onUpdate,
  onUpdateField,
}: BlockSectionProps) {
  const { t } = useTranslation('diagrams');

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="block-label">{t('editor.blockLabel')}</Label>
        <Input
          id="block-label"
          value={node.data.title}
          onBlur={onEndEdit}
          onChange={(event) => {
            onBeginEdit(`node:${node.id}:title`);
            onUpdate({ title: event.target.value });
          }}
          disabled={!editable}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="block-note">{t('editor.note')}</Label>
        <Input
          id="block-note"
          value={node.data.description ?? ''}
          onBlur={onEndEdit}
          onChange={(event) => {
            onBeginEdit(`node:${node.id}:description`);
            onUpdate({ description: event.target.value });
          }}
          disabled={!editable}
        />
      </div>
      {preset ? (
        <BlockFieldsForm
          fields={preset.fields}
          values={node.data.fields ?? {}}
          editable={editable}
          onEditStart={(key) => onBeginEdit(`node:${node.id}:field:${key}`)}
          onEditEnd={onEndEdit}
          onChange={onUpdateField}
        />
      ) : null}
    </div>
  );
}
