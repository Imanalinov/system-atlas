// Подмодуль diagrams: Отвечает за отображение и инлайн-редактирование текст-элемента доски (#18 шаг 4).
// Текст хранится в editor-store; компонент сам пишет правки своей ноды по id.

import { useEffect, useRef, useState } from 'react';
import type { NodeProps } from '@xyflow/react';
import { cn } from '@/shared/lib/utils';
import type { CanvasTextNode } from '@/directions/diagrams/core/model/editor';
import { useCanvasEditable } from '@/directions/diagrams/canvas/context/editableContext';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';

export const DEFAULT_TEXT_FONT_SIZE = 16;

export function TextNode({ id, data, selected }: NodeProps<CanvasTextNode>) {
  const editable = useCanvasEditable() && !data.locked;
  const setNodes = useEditorStore((state) => state.setNodes);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Новая (пустая) текст-нода сразу открывается в режиме ввода.
  const [editing, setEditing] = useState(() => editable && data.text === '');
  const [draft, setDraft] = useState(data.text);

  // Фокус и установка курсора в конец при входе в редактирование.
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
        node.id === id && node.type === 'textNode'
          ? { ...node, data: { ...node.data, text: next } }
          : node,
      ),
    );
  };

  const fontSize = data.fontSize ?? DEFAULT_TEXT_FONT_SIZE;
  const align = data.align ?? 'left';

  const sharedStyle = {
    fontSize,
    textAlign: align,
  } as const;

  return (
    <div
      className={cn(
        'min-w-[2rem] rounded-md px-1.5 py-1 leading-snug transition-colors',
        selected ? 'ring-primary/70 ring-2' : 'hover:ring-border hover:ring-1',
      )}
      onDoubleClick={() => {
        if (editable) {
          setDraft(data.text);
          setEditing(true);
        }
      }}
    >
      {editing ? (
        <textarea
          ref={textareaRef}
          // nodrag — чтобы React Flow не начинал перетаскивание ноды при выделении текста.
          className="nodrag nowheel text-foreground placeholder:text-muted-foreground w-full min-w-[8rem] resize-none border-none bg-transparent p-0 leading-snug outline-none"
          style={sharedStyle}
          rows={Math.max(1, draft.split('\n').length)}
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
        <div
          className={cn(
            'text-foreground whitespace-pre-wrap',
            data.text === '' && 'text-muted-foreground italic',
          )}
          style={sharedStyle}
        >
          {data.text === '' ? '…' : data.text}
        </div>
      )}
    </div>
  );
}
