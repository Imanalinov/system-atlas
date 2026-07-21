// Подмодуль diagrams: Отвечает за хоткеи инструментов, clipboard/duplicate и undo/redo редактора.

import { useEffect, useRef } from 'react';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import { isInputLikeTarget } from '@/directions/diagrams/editor/lib/dom';

type EditorClipboardActions = {
  copy: () => void;
  paste: () => void;
  duplicate: () => void;
};

export function useEditorHotkeys(
  editable: boolean,
  clipboard: EditorClipboardActions,
) {
  const clipboardRef = useRef(clipboard);
  clipboardRef.current = clipboard;
  const setTool = useEditorStore((state) => state.setTool);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);

  useEffect(() => {
    if (!editable) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField = isInputLikeTarget(target);

      // Undo/redo: Cmd/Ctrl+Z (redo — +Shift или Ctrl+Y). В полях не трогаем — там нативный undo.
      if ((event.metaKey || event.ctrlKey) && !inField) {
        const lower = event.key.toLowerCase();
        if (lower === 'c' && !event.shiftKey) {
          event.preventDefault();
          clipboardRef.current.copy();
          return;
        }
        if (lower === 'v' && !event.shiftKey) {
          event.preventDefault();
          clipboardRef.current.paste();
          return;
        }
        if (lower === 'd' && !event.shiftKey) {
          event.preventDefault();
          clipboardRef.current.duplicate();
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

      const key = event.key.toLowerCase();
      if (key === 'v') setTool('select');
      else if (key === 'h') setTool('hand');
      else if (key === 't') setTool('text');
      else if (key === 's') setTool('sticky');
      else if (key === 'f') setTool('frame');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editable, setTool, undo, redo]);
}
