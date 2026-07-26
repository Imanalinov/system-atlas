// Подмодуль diagrams: Собирает runtime-контракты редактируемости и мутаций canvas в одной границе.

import type { PropsWithChildren } from 'react';
import {
  CanvasActionsProvider,
  type CanvasActions,
} from './canvasActionsContext';
import { EditableProvider } from './editableContext';

type CanvasRuntimeProviderProps = PropsWithChildren<{
  actions: CanvasActions;
  editable: boolean;
}>;

export function CanvasRuntimeProvider({
  actions,
  children,
  editable,
}: CanvasRuntimeProviderProps) {
  return (
    <CanvasActionsProvider value={actions}>
      <EditableProvider value={editable}>{children}</EditableProvider>
    </CanvasActionsProvider>
  );
}
