// Отвечает за динамическую форму кастомных полей блока по схеме пресета.

import { useTranslation } from 'react-i18next';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { resolveBlockIcon } from '../presets/icons';
import type { BlockPresetField } from '../types/presets';

type BlockFieldValues = Record<string, unknown>;

type BlockFieldsFormProps = {
  fields: BlockPresetField[];
  values: BlockFieldValues;
  editable: boolean;
  onChange: (key: string, value: unknown) => void;
};

const asText = (value: unknown) =>
  value === undefined || value === null ? '' : String(value);

function FieldControl({
  field,
  value,
  editable,
  onChange,
}: {
  field: BlockPresetField;
  value: unknown;
  editable: boolean;
  onChange: (value: unknown) => void;
}) {
  const { t } = useTranslation('diagrams');
  const fieldId = `block-field-${field.key}`;

  switch (field.type) {
    case 'LONG_TEXT':
      return (
        <Textarea
          id={fieldId}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value || undefined)}
          disabled={!editable}
        />
      );
    case 'NUMBER':
      return (
        <Input
          id={fieldId}
          type="number"
          value={asText(value)}
          onChange={(event) =>
            onChange(event.target.value === '' ? undefined : Number(event.target.value))
          }
          disabled={!editable}
        />
      );
    case 'LINK':
      return (
        <Input
          id={fieldId}
          type="url"
          placeholder="https://"
          value={asText(value)}
          onChange={(event) => onChange(event.target.value || undefined)}
          disabled={!editable}
        />
      );
    case 'DATE':
      return (
        <Input
          id={fieldId}
          type="date"
          value={asText(value)}
          onChange={(event) => onChange(event.target.value || undefined)}
          disabled={!editable}
        />
      );
    case 'BOOLEAN':
      return (
        <label className="flex items-center gap-2 text-sm">
          <input
            id={fieldId}
            type="checkbox"
            className="border-input size-4 rounded"
            checked={Boolean(value)}
            onChange={(event) => onChange(event.target.checked)}
            disabled={!editable}
          />
          <span className="text-muted-foreground">{t('fields.enabled')}</span>
        </label>
      );
    case 'SELECT':
      return (
        <Select
          value={asText(value) || undefined}
          onValueChange={(next) => onChange(next)}
          disabled={!editable}
        >
          <SelectTrigger id={fieldId} className="w-full">
            <SelectValue placeholder={t('fields.selectPlaceholder')} />
          </SelectTrigger>
          <SelectContent>
            {(field.options ?? []).map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    default:
      return (
        <Input
          id={fieldId}
          value={asText(value)}
          onChange={(event) => onChange(event.target.value || undefined)}
          disabled={!editable}
        />
      );
  }
}

export function BlockFieldsForm({
  fields,
  values,
  editable,
  onChange,
}: BlockFieldsFormProps) {
  if (fields.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-4 border-t pt-4">
      {fields.map((field) => {
        const FieldIcon = resolveBlockIcon(field.icon);

        return (
          <div key={field.id} className="grid gap-2">
            <Label htmlFor={`block-field-${field.key}`} className="flex items-center gap-1.5">
              <FieldIcon className="text-muted-foreground size-3.5" />
              {field.label}
              {field.isRequired ? <span className="text-destructive">*</span> : null}
            </Label>
            <FieldControl
              field={field}
              value={values[field.key]}
              editable={editable}
              onChange={(value) => onChange(field.key, value)}
            />
          </div>
        );
      })}
    </div>
  );
}
