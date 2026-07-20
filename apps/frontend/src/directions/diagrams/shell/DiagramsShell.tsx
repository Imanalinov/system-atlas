// Подмодуль diagrams: Отвечает за layout направления diagrams: ReactFlowProvider вокруг всех editor-роутов.
// Живёт в lazy-чанке, чтобы React Flow не грузился вне редактора.

import { ReactFlowProvider } from '@xyflow/react';
import { Outlet } from 'react-router-dom';

export function DiagramsShell() {
  return (
    <ReactFlowProvider>
      <Outlet />
    </ReactFlowProvider>
  );
}
