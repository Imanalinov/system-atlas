// Отвечает за форму редактирования пресета блока: идентичность и набор кастомных полей.

import { Plus, Trash2 } from 'lucide-react';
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
import { BLOCK_ACCENT_TOKENS, resolveBlockAccent } from '../presets/accents';
import type { BlockFieldType, BlockPresetCategory } from '../types/presets';
import { IconPicker } from './IconPicker';

// Спец-значение пункта «без сегмента» в выборе категории.
const NO_CATEGORY = '__none__';

export type DraftField = {
  uid: string;
  label: string;
  type: BlockFieldType;
  icon: string;
  // Сырые опции SELECT через запятую (парсятся в массив при сохранении).
  options: string;
  isRequired: boolean;
};

export type DraftPreset = {
  id?: string;
  name: string;
  icon: string;
  accent: string;
  categoryId: string | null;
  fields: DraftField[];
};

const FIELD_TYPES: BlockFieldType[] = [
  'TEXT',
  'LONG_TEXT',
  'LINK',
  'NUMBER',
  'DATE',
  'BOOLEAN',
  'SELECT',
];

let fieldUidCounter = 0;
export const makeDraftField = (): DraftField => ({
  uid: `field-${(fieldUidCounter += 1)}-${Date.now()}`,
  label: '',
  type: 'TEXT',
  icon: '',
  options: '',
  isRequired: false,
});

type BlockPresetEditorProps = {
  draft: DraftPreset;
  categories: BlockPresetCategory[];
  isSaving: boolean;
  onChange: (draft: DraftPreset) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onDelete?: () => void;
};

export function BlockPresetEditor({
  draft,
  categories,
  isSaving,
  onChange,
  onSubmit,
  onCancel,
  onDelete,
}: BlockPresetEditorProps) {
  const { t } = useTranslation(['diagrams', 'common']);

  // Локализованная подпись типа поля (literal-ключи для типизированного t).
  const typeLabel = (type: BlockFieldType) => {
    switch (type) {
      case 'TEXT':
        return t('presets.typeText');
      case 'LONG_TEXT':
        return t('presets.typeLongText');
      case 'LINK':
        return t('presets.typeLink');
      case 'NUMBER':
        return t('presets.typeNumber');
      case 'DATE':
        return t('presets.typeDate');
      case 'BOOLEAN':
        return t('presets.typeBoolean');
      case 'SELECT':
        return t('presets.typeSelect');
    }
  };

  const patch = (next: Partial<DraftPreset>) => onChange({ ...draft, ...next });

  const patchField = (uid: string, next: Partial<DraftField>) =>
    onChange({
      ...draft,
      fields: draft.fields.map((field) =>
        field.uid === uid ? { ...field, ...next } : field,
      ),
    });

  const addField = () =>
    onChange({ ...draft, fields: [...draft.fields, makeDraftField()] });

  const removeField = (uid: string) =>
    onChange({ ...draft, fields: draft.fields.filter((field) => field.uid !== uid) });

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_180px_160px]">
        <div className="grid gap-2">
          <Label htmlFor="preset-name">{t('presets.name')}</Label>
          <Input
            id="preset-name"
            value={draft.name}
            maxLength={80}
            onChange={(event) => patch({ name: event.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label>{t('presets.icon')}</Label>
          <IconPicker value={draft.icon} onChange={(icon) => patch({ icon })} />
        </div>
        <div className="grid gap-2">
          <Label>{t('presets.accent')}</Label>
          <Select value={draft.accent} onValueChange={(accent) => patch({ accent })}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BLOCK_ACCENT_TOKENS.map((token) => (
                <SelectItem key={token} value={token}>
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        'flex size-4 items-center justify-center rounded',
                        resolveBlockAccent(token),
                      )}
                    >
                      <span className="size-2 rounded-full bg-current" />
                    </span>
                    {token}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-2 sm:max-w-xs">
        <Label>{t('presets.segment')}</Label>
        <Select
          value={draft.categoryId ?? NO_CATEGORY}
          onValueChange={(value) =>
            patch({ categoryId: value === NO_CATEGORY ? null : value })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_CATEGORY}>{t('presets.noSegment')}</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-3">
        <div className="flex items-center justify-between">
          <Label>{t('presets.customFields')}</Label>
          <Button type="button" variant="outline" size="sm" onClick={addField}>
            <Plus />
            {t('presets.addField')}
          </Button>
        </div>

        {draft.fields.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t('presets.noFields')}</p>
        ) : null}

        <div className="grid gap-3">
          {draft.fields.map((field) => (
            <div key={field.uid} className="grid gap-3 rounded-lg border p-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
                <div className="grid gap-2">
                  <Label htmlFor={`field-label-${field.uid}`}>{t('presets.fieldLabel')}</Label>
                  <Input
                    id={`field-label-${field.uid}`}
                    value={field.label}
                    maxLength={80}
                    onChange={(event) => patchField(field.uid, { label: event.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>{t('presets.fieldType')}</Label>
                  <Select
                    value={field.type}
                    onValueChange={(value) =>
                      patchField(field.uid, { type: value as BlockFieldType })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FIELD_TYPES.map((fieldType) => (
                        <SelectItem key={fieldType} value={fieldType}>
                          {typeLabel(fieldType)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <div className="grid gap-2">
                  <Label>{t('presets.icon')}</Label>
                  <IconPicker
                    value={field.icon}
                    onChange={(icon) => patchField(field.uid, { icon })}
                  />
                </div>
                <label className="flex items-end gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    className="border-input size-4 rounded"
                    checked={field.isRequired}
                    onChange={(event) =>
                      patchField(field.uid, { isRequired: event.target.checked })
                    }
                  />
                  {t('presets.required')}
                </label>
              </div>

              {field.type === 'SELECT' ? (
                <div className="grid gap-2">
                  <Label htmlFor={`field-options-${field.uid}`}>{t('presets.options')}</Label>
                  <Input
                    id={`field-options-${field.uid}`}
                    value={field.options}
                    placeholder={t('presets.optionsPlaceholder')}
                    onChange={(event) => patchField(field.uid, { options: event.target.value })}
                  />
                </div>
              ) : null}

              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => removeField(field.uid)}
                >
                  <Trash2 />
                  {t('presets.removeField')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div>
          {onDelete ? (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={onDelete}
              disabled={isSaving}
            >
              <Trash2 />
              {t('presets.deletePreset')}
            </Button>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
            {t('common:action.cancel')}
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? t('common:action.saving') : t('presets.save')}
          </Button>
        </div>
      </div>
    </form>
  );
}
