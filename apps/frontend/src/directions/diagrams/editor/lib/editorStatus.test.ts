// Подмодуль diagrams: Проверяет приоритет статусов в шапке редактора.
import { describe, expect, it } from 'vitest';
import { getEditorStatusKey } from './editorStatus';

const ready = {
  loadState: 'ready',
  saving: false,
  editable: true,
  dirty: false,
  savedOnce: false,
} as const;

describe('getEditorStatusKey', () => {
  it.each([
    [{ loadState: 'loading', saving: true }, 'editor.statusLoading'],
    [{ saving: true, dirty: true }, 'editor.statusSaving'],
    [{ editable: false, dirty: true }, 'editor.readOnly'],
    [{ dirty: true, savedOnce: true }, 'editor.statusUnsaved'],
    [{ savedOnce: true }, 'editor.statusSaved'],
    [{ loadState: 'blank' }, 'editor.statusBlank'],
    [{}, 'editor.statusReady'],
  ] as const)('maps %o to %s', (state, expected) => {
    expect(getEditorStatusKey({ ...ready, ...state })).toBe(expected);
  });
});
