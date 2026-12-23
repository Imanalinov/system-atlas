// Подмодуль diagrams: Отвечает за копирование, вставку и дублирование элементов доски.

import { useRef } from 'react';
import { newElementId } from '@/directions/diagrams/core/lib/id';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  createBoardClipboard,
  instantiateBoardClipboard,
  type BoardClipboard,
} from '../lib/boardClipboard';
import { cloneNode } from '../lib/boardNodes';
import type { BoardSelection } from './useBoardSelection';

export function useClipboardActions(
  selection: BoardSelection,
  editable: boolean,
) {
  const { nodes, edges, selectedNodeIds } = selection;
  const setNodes = useEditorStore((state) => state.setNodes);
  const setEdges = useEditorStore((state) => state.setEdges);
  const setSelection = useEditorStore((state) => state.setSelection);
  const takeSnapshot = useEditorStore((state) => state.takeSnapshot);
  const clipboardRef = useRef<BoardClipboard | null>(null);
  const pasteCountRef = useRef(0);

  const duplicateNode = (nodeId: string) => {
    const node = nodes.find((item) => item.id === nodeId);
    if (!node) return;

    const duplicatedId = newElementId();
    const duplicated = cloneNode(node, duplicatedId);
    takeSnapshot();
    setNodes((current) => [
      ...current.map((item) =>
        item.selected ? { ...item, selected: false } : item,
      ),
      duplicated,
    ]);
    setEdges((current) =>
      current.map((edge) =>
        edge.selected ? { ...edge, selected: false } : edge,
      ),
    );
    setSelection([duplicatedId], []);
  };

  const copySelected = () => {
    if (!editable) return;
    const clipboard = createBoardClipboard(nodes, edges, selectedNodeIds);
    if (!clipboard) return;
    clipboardRef.current = clipboard;
    pasteCountRef.current = 0;
  };

  const insertClipboard = (clipboard: BoardClipboard, step: number) => {
    const instance = instantiateBoardClipboard(
      clipboard,
      {
        x: 32 * step,
        y: 32 * step,
      },
      {
        // Копии шагов продолжают flow, а не дублируют номера исходных.
        lastFlowOrder: Math.max(
          0,
          ...edges.map((edge) => edge.data?.flowOrder ?? 0),
        ),
      },
    );
    const insertedIds = instance.nodes.map((node) => node.id);
    takeSnapshot();
    setNodes((current) => [
      ...current.map((node) =>
        node.selected ? { ...node, selected: false } : node,
      ),
      ...instance.nodes,
    ]);
    setEdges((current) => [
      ...current.map((edge) =>
        edge.selected ? { ...edge, selected: false } : edge,
      ),
      ...instance.edges,
    ]);
    setSelection(insertedIds, []);
  };

  const pasteClipboard = () => {
    if (!editable || !clipboardRef.current) return;
    pasteCountRef.current += 1;
    insertClipboard(clipboardRef.current, pasteCountRef.current);
  };

  const duplicateSelected = () => {
    if (!editable) return;
    const clipboard = createBoardClipboard(nodes, edges, selectedNodeIds);
    if (!clipboard) return;
    insertClipboard(clipboard, 1);
  };

  return {
    duplicateNode,
    copySelected,
    pasteClipboard,
    duplicateSelected,
  };
}
