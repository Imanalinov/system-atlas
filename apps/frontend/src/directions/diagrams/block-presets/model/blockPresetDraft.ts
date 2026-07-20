// Подмодуль diagrams: Отвечает за общий черновик пресета: создание, валидацию и преобразование в API payload.

import { DEFAULT_BLOCK_ACCENT } from '../config/accents';
import type {
  BlockFieldType,
  BlockPreset,
  BlockPresetFieldPayload,
} from '@/directions/diagrams/block-presets/model/types';

export type DraftField = {
  uid: string;
  label: string;
  type: BlockFieldType;
  icon: string;
  // Сырые опции SELECT через запятую (парсятся в массив при сохранении).
  options: string;
};

export type DraftPreset = {
  id?: string;
  name: string;
  icon: string;
  accent: string;
  categoryId: string | null;
  fields: DraftField[];
};

export type PresetDraftValidationKey =
  | 'presets.validationNameRequired'
  | 'presets.validationFieldLabel'
  | 'presets.validationSelectOption';

let fieldUidCounter = 0;

export const makeDraftField = (): DraftField => ({
  uid: `field-${(fieldUidCounter += 1)}-${Date.now()}`,
  label: '',
  type: 'TEXT',
  icon: '',
  options: '',
});

export const createEmptyPresetDraft = (): DraftPreset => ({
  name: '',
  icon: 'Server',
  accent: DEFAULT_BLOCK_ACCENT,
  categoryId: null,
  fields: [],
});

export const blockPresetToDraft = (preset: BlockPreset): DraftPreset => ({
  id: preset.id,
  name: preset.name,
  icon: preset.icon,
  accent: preset.accent ?? DEFAULT_BLOCK_ACCENT,
  categoryId: preset.categoryId ?? null,
  fields: preset.fields.map((field) => ({
    ...makeDraftField(),
    label: field.label,
    type: field.type,
    icon: field.icon ?? '',
    options: (field.options ?? []).join(', '),
  })),
});

const parseOptions = (raw: string) =>
  Array.from(
    new Set(
      raw
        .split(',')
        .map((option) => option.trim())
        .filter(Boolean),
    ),
  );

export const validatePresetDraft = (
  draft: DraftPreset,
): PresetDraftValidationKey | null => {
  if (!draft.name.trim()) {
    return 'presets.validationNameRequired';
  }
  for (const field of draft.fields) {
    if (!field.label.trim()) {
      return 'presets.validationFieldLabel';
    }
    if (field.type === 'SELECT' && parseOptions(field.options).length === 0) {
      return 'presets.validationSelectOption';
    }
  }
  return null;
};

export const presetDraftToPayload = (draft: DraftPreset) => ({
  name: draft.name.trim(),
  icon: draft.icon,
  accent: draft.accent,
  fields: draft.fields.map(
    (field): BlockPresetFieldPayload => ({
      label: field.label.trim(),
      type: field.type,
      icon: field.icon || undefined,
      options:
        field.type === 'SELECT' ? parseOptions(field.options) : undefined,
    }),
  ),
});
