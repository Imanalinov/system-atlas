// Подмодуль diagrams: Отвечает за отображение и инлайн-редактирование стикера доски (#18 шаг 5).
// Текст и цвет хранятся в editor-store; компонент сам пишет правки своей ноды по id.

import { useEffect, useRef, useState } from 'react';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { cn } from '@/shared/lib/utils';
import type { CanvasStickyNode } from '@/directions/diagrams/core/model/editor';
import { useCanvasEditable } from '@/directions/diagrams/canvas/context/editableContext';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  DEFAULT_STICKY_COLOR,
  STICKY_COLORS,
} from '@/directions/diagrams/canvas/config/stickyColors';
import { STICKY_MIN_SIZE } from '@/directions/diagrams/canvas/config/nodeGeometry';

export const STICKY_DEFAULT_SIZE = 180;

export function StickyNode({
  id,
  data,
  selected,
}: NodeProps<CanvasStickyNode>) {
  const editable = useCanvasEditable() && !data.locked;
  const setNodes = useEditorStore((state) => state.setNodes);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Новый (пустой) стикер сразу открывается в режиме ввода.
  const [editing, setEditing] = useState(() => editable && data.text === '');
  const [draft, setDraft] = useState(data.text);

  useEffect(() => {
    if (!editing) return;
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  const commit = () => {
    setEditing(false);
    const next = draft;
    if (next === data.text) {
      return;
    }
    takeSnapshot();
    setNodes((current) =>
      current.map((node) =>
        node.id === id && node.type === 'stickyNode'
          ? { ...node, data: { ...node.data, text: next } }
          : node,
      ),
    );
  };

  const colorClass = STICKY_COLORS[data.color ?? DEFAULT_STICKY_COLOR];

  return (
    <div
      className={cn(
        'flex size-full min-h-full min-w-full flex-col rounded-md border p-3 text-sm shadow-sm transition-shadow',
        colorClass,
        selected && 'ring-primary ring-2',
      )}
      onDoubleClick={() => {
        if (editable) {
          setDraft(data.text);
          setEditing(true);
        }
      }}
    >
      <NodeResizer
        isVisible={editable && selected}
        minWidth={STICKY_MIN_SIZE}
        minHeight={STICKY_MIN_SIZE}
        lineClassName="!border-primary"
        handleClassName="!size-2 !rounded-sm !border-background !bg-primary"
      />

      {editing ? (
        <textarea
          ref={textareaRef}
          // nodrag/nowheel — чтобы React Flow не таскал ноду и не зумил при работе с текстом.
          className="nodrag nowheel size-full flex-1 resize-none border-none bg-transparent p-0 leading-snug outline-none placeholder:opacity-60"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              commit();
            }
          }}
        />
      ) : (
        <div className="size-full flex-1 overflow-hidden whitespace-pre-wrap">
          {data.text === '' ? <span className="opacity-50">…</span> : data.text}
        </div>
      )}
    </div>
  );
}
