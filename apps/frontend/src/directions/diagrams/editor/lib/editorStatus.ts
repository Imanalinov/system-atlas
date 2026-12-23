// Подмодуль diagrams: Отвечает за выбор статуса в шапке редактора: выводится из состояния, а не ставится вручную.

type EditorStatusState = {
  loadState: 'loading' | 'ready' | 'blank' | 'error';
  saving: boolean;
  editable: boolean;
  dirty: boolean;
  savedOnce: boolean;
};

// Возвращает ключ перевода. Порядок проверок задаёт приоритет статусов.
export const getEditorStatusKey = ({
  loadState,
  saving,
  editable,
  dirty,
  savedOnce,
}: EditorStatusState) => {
  if (loadState === 'loading') return 'editor.statusLoading';
  if (saving) return 'editor.statusSaving';
  if (!editable) return 'editor.readOnly';
  if (dirty) return 'editor.statusUnsaved';
  if (savedOnce) return 'editor.statusSaved';
  return loadState === 'blank' ? 'editor.statusBlank' : 'editor.statusReady';
};
