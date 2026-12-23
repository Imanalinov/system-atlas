// Подмодуль diagrams: Отвечает за хоткеи инструментов, удаление, clipboard/duplicate и undo/redo редактора.

import { useEffect, useRef } from 'react';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  isInputLikeTarget,
  isOverlayTarget,
  isSelectTrigger,
} from '@/directions/diagrams/editor/lib/dom';

type EditorKeyboardActions = {
  copy: () => void;
  paste: () => void;
  duplicate: () => void;
  deleteSelected: () => void;
  nudge: (delta: { x: number; y: number }) => boolean;
  endNudge: () => void;
};

export function useEditorHotkeys(
  editable: boolean,
  actions: EditorKeyboardActions,
) {
  const actionsRef = useRef(actions);
  const pressedArrowKeysRef = useRef(new Set<string>());
  actionsRef.current = actions;
  const setTool = useEditorStore((state) => state.setTool);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);

  useEffect(() => {
    if (!editable) return;
    const pressedArrowKeys = pressedArrowKeysRef.current;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (isOverlayTarget(target)) return;
      const inField = isInputLikeTarget(target);

      // Undo/redo: Cmd/Ctrl+Z (redo — +Shift или Ctrl+Y). В полях не трогаем — там нативный undo.
      if ((event.metaKey || event.ctrlKey) && !inField) {
        const lower = event.key.toLowerCase();
        if (lower === 'c' && !event.shiftKey) {
          event.preventDefault();
          actionsRef.current.copy();
          return;
        }
        if (lower === 'v' && !event.shiftKey) {
          event.preventDefault();
          actionsRef.current.paste();
          return;
        }
        if (lower === 'd' && !event.shiftKey) {
          event.preventDefault();
          actionsRef.current.duplicate();
          return;
        }
        if (lower === 'z') {
          event.preventDefault();
          if (event.shiftKey) redo();
          else undo();
          return;
        }
        if (lower === 'y') {
          event.preventDefault();
          redo();
          return;
        }
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (inField) return;

      const step = event.shiftKey ? 16 : 1;
      const delta =
        event.key === 'ArrowLeft'
          ? { x: -step, y: 0 }
          : event.key === 'ArrowRight'
            ? { x: step, y: 0 }
            : event.key === 'ArrowUp'
              ? { x: 0, y: -step }
              : event.key === 'ArrowDown'
                ? { x: 0, y: step }
                : null;
      if (
        delta &&
        !isSelectTrigger(target) &&
        actionsRef.current.nudge(delta)
      ) {
        pressedArrowKeys.add(event.key);
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'v') setTool('select');
      else if (key === 'h') setTool('hand');
      else if (key === 't') setTool('text');
      else if (key === 's') setTool('sticky');
      else if (key === 'f') setTool('frame');
    };

    // Удаление идёт через действия доски, а не через встроенный delete React Flow: тот не знает
    // о блокировках и пишет блок и его связи в историю отдельными шагами. Фаза bubble нужна,
    // чтобы связь с точкой перегиба в фокусе успела перехватить клавишу и удалить только точку.
    const onDeleteKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        isInputLikeTarget(event.target) ||
        isOverlayTarget(event.target)
      ) {
        return;
      }
      event.preventDefault();
      actionsRef.current.deleteSelected();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (!event.key.startsWith('Arrow')) return;
      pressedArrowKeys.delete(event.key);
      if (pressedArrowKeys.size === 0) {
        actionsRef.current.endNudge();
      }
    };
    const onBlur = () => {
      pressedArrowKeys.clear();
      actionsRef.current.endNudge();
    };

    // Capture нужен, чтобы custom nudge опередил встроенное arrow-перемещение React Flow,
    // не отключая остальные keyboard-a11y возможности библиотеки.
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keydown', onDeleteKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keydown', onDeleteKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      pressedArrowKeys.clear();
      actionsRef.current.endNudge();
    };
  }, [editable, setTool, undo, redo]);
}
