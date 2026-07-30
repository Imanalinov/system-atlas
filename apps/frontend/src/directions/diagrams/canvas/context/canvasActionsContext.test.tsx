// Подмодуль diagrams: Проверяет canvas contracts для editable и read-only композиций без зависимости от editor.

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  type CanvasActions,
  useCanvasActions,
} from './canvasActionsContext';
import { CanvasRuntimeProvider } from './CanvasRuntimeProvider';
import { useCanvasEditable } from './editableContext';

function CanvasContractProbe({
  onActions,
}: {
  onActions: (actions: CanvasActions) => void;
}) {
  const actions = useCanvasActions();
  const editable = useCanvasEditable();
  onActions(actions);
  return <span>{editable ? 'editable' : 'read-only'}</span>;
}

describe('canvas contexts', () => {
  it.each([
    { editable: true, label: 'editable' },
    { editable: false, label: 'read-only' },
  ])('явно собирает $label canvas', ({ editable, label }) => {
    const actions: CanvasActions = {
      takeSnapshot: vi.fn(),
      updateNodes: vi.fn(),
      updateEdges: vi.fn(),
    };
    const onActions = vi.fn();

    const html = renderToStaticMarkup(
      <CanvasRuntimeProvider actions={actions} editable={editable}>
        <CanvasContractProbe onActions={onActions} />
      </CanvasRuntimeProvider>,
    );

    expect(html).toContain(label);
    expect(onActions).toHaveBeenCalledWith(actions);
  });
});
