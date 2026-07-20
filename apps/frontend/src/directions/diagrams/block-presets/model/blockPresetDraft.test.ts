// Подмодуль diagrams: Проверяет общий черновик пресета и его преобразование в API payload.

import { describe, expect, it } from 'vitest';
import {
  blockPresetToDraft,
  createEmptyPresetDraft,
  makeDraftField,
  presetDraftToPayload,
  validatePresetDraft,
} from './blockPresetDraft';

describe('blockPresetDraft', () => {
  it('создаёт пустой черновик с безопасными значениями по умолчанию', () => {
    expect(createEmptyPresetDraft()).toMatchObject({
      name: '',
      icon: 'Server',
      categoryId: null,
      fields: [],
    });
  });

  it('валидирует название, подписи полей и варианты SELECT', () => {
    const draft = createEmptyPresetDraft();
    expect(validatePresetDraft(draft)).toBe('presets.validationNameRequired');

    draft.name = 'Payment API';
    draft.fields = [makeDraftField()];
    expect(validatePresetDraft(draft)).toBe('presets.validationFieldLabel');

    draft.fields[0] = {
      ...draft.fields[0],
      label: 'Region',
      type: 'SELECT',
    };
    expect(validatePresetDraft(draft)).toBe('presets.validationSelectOption');
  });

  it('обрезает значения и удаляет дубликаты вариантов SELECT', () => {
    const draft = createEmptyPresetDraft();
    draft.name = '  Payment API  ';
    draft.fields = [
      {
        ...makeDraftField(),
        label: '  Region  ',
        type: 'SELECT',
        options: ' EU, US, EU,  ',
      },
    ];

    expect(presetDraftToPayload(draft)).toMatchObject({
      name: 'Payment API',
      fields: [
        {
          label: 'Region',
          type: 'SELECT',
          options: ['EU', 'US'],
        },
      ],
    });
  });

  it('восстанавливает черновик существующего пресета для страницы настроек', () => {
    const draft = blockPresetToDraft({
      id: 'preset-1',
      workspaceId: 'workspace-1',
      categoryId: 'category-1',
      key: 'payment-api',
      name: 'Payment API',
      icon: 'Server',
      accent: null,
      isSystem: false,
      isFavorite: false,
      fields: [
        {
          id: 'field-1',
          key: 'region',
          label: 'Region',
          type: 'SELECT',
          options: ['EU', 'US'],
          order: 0,
        },
      ],
    });

    expect(draft).toMatchObject({
      id: 'preset-1',
      categoryId: 'category-1',
      fields: [
        {
          label: 'Region',
          type: 'SELECT',
          options: 'EU, US',
        },
      ],
    });
  });
});
