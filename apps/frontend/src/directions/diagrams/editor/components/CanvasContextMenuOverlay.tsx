// Подмодуль diagrams: Отвечает за контекстное меню элементов полотна: Duplicate/Swap direction/Delete
// по координатам курсора. Закрывается по клику, Escape и resize окна.

import { ArrowLeftRight, Copy, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';

export type CanvasContextMenu =
  | {
      kind: 'node';
      nodeId: string;
      x: number;
      y: number;
    }
  | {
      kind: 'edge';
      edgeId: string;
      x: number;
      y: number;
    };

type CanvasContextMenuOverlayProps = {
  menu: CanvasContextMenu;
  node?: CanvasFlowNode;
  edge?: CanvasFlowEdge;
  onDuplicateNode: (nodeId: string) => void;
  onSwapEdgeDirection: (edgeId: string) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function CanvasContextMenuOverlay({
  menu,
  node,
  edge,
  onDuplicateNode,
  onSwapEdgeDirection,
  onDelete,
  onClose,
}: CanvasContextMenuOverlayProps) {
  const { t } = useTranslation('diagrams');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('click', onClose);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('click', onClose);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  return (
    <div
      className="bg-popover text-popover-foreground fixed z-50 min-w-40 overflow-hidden rounded-md border p-1 shadow-md"
      style={{
        left: menu.x,
        top: menu.y,
      }}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      {menu.kind === 'node' && node ? (
        <button
          type="button"
          className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm"
          onClick={() => onDuplicateNode(node.id)}
        >
          <Copy className="size-4" />
          {t('editor.duplicate')}
        </button>
      ) : null}

      {menu.kind === 'edge' && edge ? (
        <button
          type="button"
          className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm"
          onClick={() => onSwapEdgeDirection(edge.id)}
        >
          <ArrowLeftRight className="size-4" />
          {t('editor.swapDirection')}
        </button>
      ) : null}

      <button
        type="button"
        className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm"
        onClick={onDelete}
      >
        <Trash2 className="size-4" />
        {t('editor.delete')}
      </button>
    </div>
  );
}
