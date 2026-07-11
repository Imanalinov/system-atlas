// Отвечает за сохранение диаграммы: мутация save с optimistic lock,
// сохранение undo/redo-истории (доска не заменяется) и фоновая генерация preview.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { saveDiagram } from '../api/diagrams';
import { diagramsKeys } from '../api/queryKeys';
import { captureDiagramPreview } from '../utils/diagramSnapshot';
import { useEditorStore } from '../store/editorStore';
import type { DiagramMeta } from './useEditorData';

type UseEditorSaveInput = {
  diagramId: string | undefined;
  diagramMeta: DiagramMeta;
  setDiagramMeta: (meta: DiagramMeta) => void;
  title: string;
  setTitle: (title: string) => void;
  onError: (message: string) => void;
};

export function useEditorSave({
  diagramId,
  diagramMeta,
  setDiagramMeta,
  title,
  setTitle,
  onError,
}: UseEditorSaveInput) {
  const { t } = useTranslation('diagrams');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Тамбнейл, снятый в фоне после прошлого сохранения; уйдёт со следующим PUT
  // (backend сохраняет старый preview, если поле не прислано).
  const pendingPreviewRef = useRef<string | undefined>(undefined);
  const [savedOnce, setSavedOnce] = useState(false);
  const mutation = useMutation({ mutationFn: saveDiagram });
  const { mutateAsync } = mutation;

  // Переключение на другую диаграмму сбрасывает признак «уже сохраняли».
  useEffect(() => {
    setSavedOnce(false);
    pendingPreviewRef.current = undefined;
  }, [diagramId]);

  const save = useCallback(async () => {
    onError('');

    if (!diagramMeta.id || !diagramMeta.updatedAt) {
      onError(t('editor.saveRequiresProject'));
      return;
    }

    // Канон доски читаем из стора в момент сохранения, а не через реактивные подписки.
    const { nodes, edges } = useEditorStore.getState();

    try {
      const saved = await mutateAsync({
        id: diagramMeta.id,
        projectId: diagramMeta.projectId,
        title,
        nodes,
        edges,
        // Optimistic lock: с каким updatedAt диаграмма была загружена/сохранена в последний раз.
        updatedAt: diagramMeta.updatedAt,
        previewImage: pendingPreviewRef.current,
      });
      pendingPreviewRef.current = undefined;

      // Ids узлов/рёбер стабильны, поэтому доску не заменяем:
      // undo/redo-история и выбор переживают сохранение (аудит, п.23).
      setDiagramMeta({
        id: saved.id,
        projectId: saved.projectId ?? diagramMeta.projectId,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
        publicationStatus: saved.publicationStatus,
        publicId: saved.publicId,
        publishedAt: saved.publishedAt,
      });
      setTitle(saved.title);
      useEditorStore.getState().markSaved();
      setSavedOnce(true);

      if (diagramMeta.projectId) {
        queryClient.invalidateQueries({
          queryKey: diagramsKeys.list(diagramMeta.projectId),
        });
      }

      // Preview снимаем после ответа сервера, вне критического пути save (аудит, п.24).
      window.setTimeout(async () => {
        const currentNodes = useEditorStore.getState().nodes;
        pendingPreviewRef.current = await captureDiagramPreview(currentNodes);
      }, 0);

      if (!diagramId && saved.id) {
        navigate(`/diagrams/editor/${saved.id}`, { replace: true });
      }
    } catch (caught) {
      onError(getFriendlyErrorMessage(caught));
    }
  }, [
    diagramId,
    diagramMeta,
    mutateAsync,
    navigate,
    onError,
    queryClient,
    setDiagramMeta,
    setTitle,
    t,
    title,
  ]);

  return {
    save,
    saving: mutation.isPending,
    savedOnce,
  };
}
