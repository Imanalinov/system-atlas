// Подмодуль diagrams: Отображает resizable frame-контейнер; дочерние ноды перемещаются через parentId React Flow.

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import type { CanvasFrameNode } from '@/directions/diagrams/core/model/editor';
import { useCanvasEditable } from '@/directions/diagrams/canvas/context/editableContext';
import {
  DEFAULT_FRAME_COLOR,
  FRAME_COLORS,
} from '@/directions/diagrams/canvas/config/frameColors';
import { resizeFrameLaneDivider } from '@/directions/diagrams/canvas/config/frameLanes';
import {
  FRAME_MIN_HEIGHT,
  FRAME_MIN_WIDTH,
} from '@/directions/diagrams/canvas/config/nodeGeometry';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';

export function FrameNode({ id, data, selected }: NodeProps<CanvasFrameNode>) {
  const { t } = useTranslation('diagrams');
  const editable = useCanvasEditable() && !data.locked;
  const setNodes = useEditorStore((state) => state.setNodes);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);
  const frameRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(data.title);
  const lanes = data.layout === 'free' ? [] : (data.lanes ?? []);

  useEffect(() => {
    if (!editingTitle) return;
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, [editingTitle]);

  const commitTitle = () => {
    setEditingTitle(false);
    const nextTitle = titleDraft.trim();
    if (!nextTitle || nextTitle === data.title) return;
    takeSnapshot();
    setNodes((nodes) =>
      nodes.map((node) =>
        node.id === id && node.type === 'frameNode'
          ? { ...node, data: { ...node.data, title: nextTitle } }
          : node,
      ),
    );
  };

  const startDividerDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    dividerIndex: number,
  ) => {
    if (!editable || !frameRef.current || lanes.length < 2) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = frameRef.current.getBoundingClientRect();
    const start = data.layout === 'vertical' ? event.clientX : event.clientY;
    const total =
      data.layout === 'vertical' ? rect.width : Math.max(1, rect.height - 32);
    const initialLanes = lanes.map((lane) => ({ ...lane }));
    takeSnapshot();

    const onPointerMove = (moveEvent: PointerEvent) => {
      const current =
        data.layout === 'vertical' ? moveEvent.clientX : moveEvent.clientY;
      const nextLanes = resizeFrameLaneDivider(
        initialLanes,
        dividerIndex,
        (current - start) / total,
      );
      setNodes((nodes) =>
        nodes.map((node) =>
          node.id === id && node.type === 'frameNode'
            ? { ...node, data: { ...node.data, lanes: nextLanes } }
            : node,
        ),
      );
    };
    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return (
    <div
      ref={frameRef}
      className={cn(
        'relative size-full rounded-xl border-2 border-dashed transition-colors',
        FRAME_COLORS[data.color ?? DEFAULT_FRAME_COLOR],
        selected && 'ring-primary ring-2 ring-offset-2 ring-offset-background',
      )}
    >
      <NodeResizer
        isVisible={editable && selected}
        minWidth={FRAME_MIN_WIDTH}
        minHeight={FRAME_MIN_HEIGHT}
        lineClassName="!border-primary"
        handleClassName="!size-2 !rounded-sm !border-background !bg-primary"
      />
      <div
        className="px-3 py-2"
        onDoubleClick={(event) => {
          if (!editable) return;
          event.stopPropagation();
          setTitleDraft(data.title);
          setEditingTitle(true);
        }}
      >
        {editingTitle ? (
          <input
            ref={titleInputRef}
            aria-label={t('editor.frameTitle')}
            className="nodrag nowheel text-foreground ring-primary/50 w-full max-w-48 rounded-sm bg-background px-1 py-0.5 text-xs font-semibold tracking-wide outline-none ring-1"
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
            onBlur={commitTitle}
            onPointerDown={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                commitTitle();
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                setTitleDraft(data.title);
                setEditingTitle(false);
              }
            }}
          />
        ) : (
          <span className="text-foreground/80 pointer-events-none text-xs font-semibold tracking-wide">
            {data.title}
          </span>
        )}
      </div>
      {lanes.length >= 2 ? (
        <div
          className={cn(
            'absolute inset-x-0 top-8 bottom-0 flex overflow-hidden rounded-b-[10px]',
            data.layout === 'vertical' ? 'flex-row' : 'flex-col',
          )}
        >
          {lanes.map((lane) => (
            <div
              key={lane.id}
              className={cn(
                'border-border/70 relative min-h-0 min-w-0',
                data.layout === 'vertical'
                  ? 'border-r last:border-r-0'
                  : 'border-b last:border-b-0',
              )}
              style={{ flex: lane.ratio }}
            >
              <span className="text-muted-foreground pointer-events-none absolute top-2 left-2 font-mono text-[10px] font-medium tracking-wide uppercase">
                {lane.title}
              </span>
            </div>
          ))}
          {editable
            ? lanes.slice(0, -1).map((lane, index) => {
                const offset =
                  lanes
                    .slice(0, index + 1)
                    .reduce((sum, item) => sum + item.ratio, 0) * 100;
                return (
                  <div
                    key={`${lane.id}:divider`}
                    role="separator"
                    aria-orientation={
                      data.layout === 'vertical' ? 'vertical' : 'horizontal'
                    }
                    className={cn(
                      'nodrag nowheel absolute z-10',
                      data.layout === 'vertical'
                        ? 'inset-y-0 w-2 -translate-x-1 cursor-col-resize'
                        : 'inset-x-0 h-2 -translate-y-1 cursor-row-resize',
                    )}
                    style={
                      data.layout === 'vertical'
                        ? { left: `${offset}%` }
                        : { top: `${offset}%` }
                    }
                    onPointerDown={(event) =>
                      startDividerDrag(event, index)
                    }
                  />
                );
              })
            : null}
        </div>
      ) : null}
    </div>
  );
}
