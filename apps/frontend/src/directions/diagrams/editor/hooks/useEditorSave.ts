// Подмодуль diagrams: Координирует ручное и автоматическое сохранение диаграммы: debounce, очередь,
// optimistic lock, повтор временных ошибок и фоновую генерацию preview.

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { saveDiagram } from '@/directions/diagrams/core/api/diagrams';
import { diagramsKeys } from '@/directions/diagrams/core/api/queryKeys';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import { captureDiagramPreview } from '@/directions/diagrams/editor/lib/diagramSnapshot';
import {
  classifySaveIssue,
  type SaveIssue,
} from '@/directions/diagrams/editor/lib/saveIssue';
import type { DiagramMeta } from './useEditorData';

const AUTOSAVE_DELAY_MS = 1_200;
const RETRY_DELAYS_MS = [5_000, 15_000, 30_000] as const;

type UseEditorSaveInput = {
  diagramId: string | undefined;
  diagramMeta: DiagramMeta;
  setDiagramMeta: (meta: DiagramMeta) => void;
  title: string;
  setTitle: (title: string) => void;
  autosaveEnabled: boolean;
};

export function useEditorSave({
  diagramId,
  diagramMeta,
  setDiagramMeta,
  title,
  setTitle,
  autosaveEnabled,
}: UseEditorSaveInput) {
  const { t } = useTranslation('diagrams');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const dirty = useEditorStore((state) => state.dirty);
  const revision = useEditorStore((state) => state.revision);
  const [saving, setSaving] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);
  const [saveIssue, setSaveIssue] = useState<SaveIssue | null>(null);

  const diagramIdRef = useRef(diagramId);
  const diagramMetaRef = useRef(diagramMeta);
  const titleRef = useRef(title);
  const autosaveEnabledRef = useRef(autosaveEnabled);
  const pendingPreviewRef = useRef<string | undefined>(undefined);
  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const conflictRef = useRef(false);
  const retryAttemptRef = useRef(0);
  const retryTimerRef = useRef<number | undefined>(undefined);
  const requestSaveRef = useRef<() => void>(() => undefined);

  diagramIdRef.current = diagramId;
  diagramMetaRef.current = diagramMeta;
  titleRef.current = title;
  autosaveEnabledRef.current = autosaveEnabled;

  const clearRetry = useCallback(() => {
    if (retryTimerRef.current !== undefined) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = undefined;
    }
  }, []);

  const scheduleRetry = useCallback(() => {
    clearRetry();
    const delayIndex = Math.min(
      retryAttemptRef.current,
      RETRY_DELAYS_MS.length - 1,
    );
    retryAttemptRef.current += 1;
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = undefined;
      if (autosaveEnabledRef.current && useEditorStore.getState().dirty) {
        requestSaveRef.current();
      }
    }, RETRY_DELAYS_MS[delayIndex]);
  }, [clearRetry]);

  const runSave = useCallback(async () => {
    const meta = diagramMetaRef.current;
    if (!meta.id || !meta.updatedAt) {
      setSaveIssue({
        kind: 'unknown',
        message: t('editor.saveRequiresProject'),
      });
      return;
    }

    const startedDiagramId = diagramIdRef.current;
    const { nodes, edges, revision: savedRevision } = useEditorStore.getState();
    const savedTitle = titleRef.current;
    const previewImage = pendingPreviewRef.current;
    inFlightRef.current = true;
    setSaving(true);
    setSaveIssue(null);

    let succeeded = false;
    try {
      const saved = await saveDiagram({
        id: meta.id,
        projectId: meta.projectId,
        title: savedTitle,
        nodes,
        edges,
        updatedAt: meta.updatedAt,
        previewImage,
      });

      // Ответ от ранее открытой диаграммы не должен менять новый экран.
      if (diagramIdRef.current !== startedDiagramId) return;

      if (pendingPreviewRef.current === previewImage) {
        pendingPreviewRef.current = undefined;
      }

      const nextMeta: DiagramMeta = {
        id: saved.id,
        projectId: saved.projectId ?? meta.projectId,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
        publicationStatus: saved.publicationStatus,
        publicId: saved.publicId,
        publishedAt: saved.publishedAt,
      };
      diagramMetaRef.current = nextMeta;
      setDiagramMeta(nextMeta);

      // Не откатываем заголовок, если пользователь успел изменить его во время запроса.
      if (useEditorStore.getState().revision === savedRevision) {
        setTitle(saved.title);
      }
      useEditorStore.getState().markSaved(savedRevision);
      setSavedOnce(true);
      setSaveIssue(null);
      retryAttemptRef.current = 0;
      conflictRef.current = false;
      succeeded = true;

      if (meta.projectId) {
        queryClient.invalidateQueries({
          queryKey: diagramsKeys.list(meta.projectId),
        });
      }

      // Preview снимается вне критического пути и отправляется со следующим сохранением.
      window.setTimeout(async () => {
        const currentDiagramId = diagramIdRef.current;
        const currentNodes = useEditorStore.getState().nodes;
        const preview = await captureDiagramPreview(currentNodes);
        if (diagramIdRef.current === currentDiagramId) {
          pendingPreviewRef.current = preview;
        }
      }, 0);

      if (!startedDiagramId && saved.id) {
        navigate(`/diagrams/editor/${saved.id}`, { replace: true });
      }
    } catch (caught) {
      if (diagramIdRef.current !== startedDiagramId) return;

      const issueKind = classifySaveIssue(caught);
      setSaveIssue({
        kind: issueKind,
        message: t('editor.saveFailed', {
          message: getFriendlyErrorMessage(caught),
        }),
      });
      if (issueKind === 'conflict') {
        conflictRef.current = true;
        clearRetry();
      } else if (issueKind === 'temporary') {
        scheduleRetry();
      }
    } finally {
      inFlightRef.current = false;
      setSaving(false);

      const shouldSaveAgain =
        succeeded && (queuedRef.current || useEditorStore.getState().dirty);
      queuedRef.current = false;
      if (shouldSaveAgain) {
        requestSaveRef.current();
      }
    }
  }, [
    clearRetry,
    navigate,
    queryClient,
    scheduleRetry,
    setDiagramMeta,
    setTitle,
    t,
  ]);

  const requestSave = useCallback(() => {
    if (conflictRef.current) return;

    clearRetry();
    if (inFlightRef.current) {
      queuedRef.current = true;
      return;
    }
    void runSave();
  }, [clearRetry, runSave]);
  requestSaveRef.current = requestSave;

  // Смена диаграммы полностью сбрасывает состояние coordinator и отложенные повторы.
  useEffect(() => {
    setSavedOnce(false);
    setSaveIssue(null);
    pendingPreviewRef.current = undefined;
    queuedRef.current = false;
    conflictRef.current = false;
    retryAttemptRef.current = 0;
    clearRetry();
  }, [clearRetry, diagramId]);

  // Каждая новая revision перезапускает debounce; cleanup корректен и в React Strict Mode.
  useEffect(() => {
    if (!autosaveEnabled || !dirty || conflictRef.current) return;

    const timer = window.setTimeout(() => requestSave(), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [autosaveEnabled, dirty, requestSave, revision]);

  // Возврат сети ускоряет отложенный retry, но сохраняет правило одного запроса в полёте.
  useEffect(() => {
    const handleOnline = () => {
      if (!autosaveEnabledRef.current || !useEditorStore.getState().dirty)
        return;
      clearRetry();
      requestSaveRef.current();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [clearRetry]);

  useEffect(() => () => clearRetry(), [clearRetry]);

  return {
    save: requestSave,
    retrySave: requestSave,
    saving,
    savedOnce,
    saveIssue,
  };
}
