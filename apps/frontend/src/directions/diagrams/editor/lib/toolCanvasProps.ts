// Подмодуль diagrams: Отвечает за поведение холста под выбранный инструмент: панорама, расстановка, выбор.

import type { EditorTool } from '@/directions/diagrams/core/model/editor';

// Инструмент задаёт навигацию канвы: hand — pan везде и выбор/перетаскивание выключены;
// select — дефолтное поведение (рамка выделения + drag нод по роли).
export const getToolCanvasProps = (tool: EditorTool, editable: boolean) =>
  tool === 'hand'
    ? {
        panOnDrag: true,
        selectionOnDrag: false,
        nodesDraggable: false,
        elementsSelectable: false,
        className: 'cursor-grab active:cursor-grabbing',
      }
    : tool === 'text' || tool === 'sticky' || tool === 'frame'
      ? {
          // Режим расстановки: клик по холсту создаёт элемент (handlePaneClick).
          selectionOnDrag: false,
          nodesDraggable: false,
          className: tool === 'text' ? 'cursor-text' : 'cursor-copy',
        }
      : {
          nodesDraggable: editable,
        };
