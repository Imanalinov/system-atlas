// Подмодуль diagrams: Отвечает за защиту от потери несохранённых изменений редактора:
// нативное beforeunload-предупреждение и блокировку внутренней навигации (useBlocker).

import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';

export function useUnsavedChangesGuard(editable: boolean) {
  const dirty = useEditorStore((state) => state.dirty);
  const active = editable && dirty;

  // Внутренняя навигация (переключение диаграмм, уход на главную) — через confirm-диалог.
  // dirty читается из стора в момент навигации, чтобы не зависеть от устаревшего замыкания
  // (например, удаление открытой диаграммы снимает dirty и сразу навигирует).
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      editable &&
      useEditorStore.getState().dirty &&
      currentLocation.pathname !== nextLocation.pathname,
  );

  // Закрытие вкладки/перезагрузка — нативное предупреждение браузера.
  useEffect(() => {
    if (!active) return;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Chrome показывает диалог только при выставленном returnValue.
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [active]);

  // Если изменения сохранили, пока confirm-диалог открыт, — блокировка больше не нужна.
  useEffect(() => {
    if (!active && blocker.state === 'blocked') {
      blocker.reset();
    }
  }, [active, blocker]);

  return blocker;
}
