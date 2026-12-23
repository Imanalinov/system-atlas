// Подмодуль diagrams: Отвечает за загрузку данных редактора (диаграмма, доступ, список диаграмм, пресеты)
// через TanStack Query и одноразовую синхронизацию загруженной диаграммы в editorStore.

import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mainApi } from '@/modules/core/api';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateDiagram, type WorkspaceRole } from '@/shared/types/roles';
import {
  getBlockPresetCategories,
  getBlockPresets,
} from '@/directions/diagrams/block-presets/api/blockPresets';
import { getDiagram } from '@/directions/diagrams/core/api/diagrams';
import { getDiagrams } from '@/directions/diagrams/diagram-management/api/diagrams';
import { getDiagramPatterns } from '@/directions/diagrams/patterns/api/patterns';
import { diagramsKeys } from '@/directions/diagrams/core/api/queryKeys';
import { createBlankDiagram } from '@/directions/diagrams/core/model/blankDiagram';
import { classifyLoadIssue } from '@/directions/diagrams/editor/lib/loadIssue';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  toDiagramMeta,
  type DiagramMeta,
} from '@/directions/diagrams/editor/lib/diagramMeta';

export type AccessMeta = {
  workspaceName?: string;
  projectName?: string;
  role?: WorkspaceRole;
};

// blank — редактор открыт без диаграммы: пустая доска без сохранения.
// error — диаграмма не загрузилась: вместо доски показывается экран ошибки.
export type EditorLoadState = 'loading' | 'ready' | 'blank' | 'error';

export function useEditorData(diagramId: string | undefined) {
  const { t } = useTranslation('diagrams');
  const replaceBoard = useEditorStore((state) => state.replaceBoard);
  const resetBoard = useEditorStore((state) => state.resetBoard);

  const [diagramMeta, setDiagramMeta] = useState<DiagramMeta>({});
  const [title, setTitle] = useState(() => t('editor.untitled'));
  const [editable, setEditable] = useState(true);
  const [loadState, setLoadState] = useState<EditorLoadState>('loading');
  // Доска синхронизируется в стор один раз на диаграмму: фоновые refetch канон не трогают.
  const syncedRef = useRef<string | null>(null);
  const syncKey = diagramId ?? 'blank';

  // Контент диаграммы не кэшируем (gcTime 0): открытие всегда тянет свежую версию с сервера.
  const diagramQuery = useQuery({
    queryKey: diagramsKeys.detail(syncKey),
    queryFn: () => getDiagram(diagramId as string),
    enabled: Boolean(diagramId),
    staleTime: 0,
    gcTime: 0,
  });

  const patternsQuery = useQuery({
    queryKey: diagramsKeys.patterns,
    queryFn: getDiagramPatterns,
  });

  const projectId = diagramQuery.data?.projectId;
  const projectQuery = useQuery({
    queryKey: diagramsKeys.project(projectId ?? ''),
    queryFn: () => mainApi.getProject(projectId as string),
    enabled: Boolean(projectId),
  });

  const workspaceId = projectQuery.data?.workspaceId;
  const workspaceQuery = useQuery({
    queryKey: diagramsKeys.workspace(workspaceId ?? ''),
    queryFn: () => mainApi.getWorkspace(workspaceId as string),
    enabled: Boolean(workspaceId),
  });

  const diagramsListQuery = useQuery({
    queryKey: diagramsKeys.list(projectId ?? ''),
    queryFn: () => getDiagrams(projectId as string),
    enabled: Boolean(projectId),
  });

  const presetsQuery = useQuery({
    queryKey: diagramsKeys.blockPresets(workspaceId ?? ''),
    queryFn: () => getBlockPresets(workspaceId as string),
    enabled: Boolean(workspaceId),
  });

  const categoriesQuery = useQuery({
    queryKey: diagramsKeys.blockPresetCategories(workspaceId ?? ''),
    queryFn: () => getBlockPresetCategories(workspaceId as string),
    enabled: Boolean(workspaceId),
  });

  // Смена диаграммы: чистим доску сразу, чтобы не мелькало состояние прежней диаграммы.
  useEffect(() => {
    syncedRef.current = null;
    resetBoard();
    setDiagramMeta({});
    setLoadState('loading');
  }, [syncKey, resetBoard]);

  // Одноразовая синхронизация в стор: после загрузки диаграммы и резолва роли workspace.
  useEffect(() => {
    if (syncedRef.current === syncKey) return;

    const applyFallback = () => {
      const fallback = createBlankDiagram();
      syncedRef.current = syncKey;
      setEditable(true);
      setTitle(fallback.title);
      setDiagramMeta({});
      replaceBoard(fallback.nodes, fallback.edges);
      setLoadState('blank');
    };

    if (!diagramId) {
      applyFallback();
      return;
    }

    // syncedRef не трогаем: успешный повтор загрузит диаграмму обычным путём.
    if (diagramQuery.isError) {
      setEditable(false);
      setLoadState('error');
      return;
    }

    const diagram = diagramQuery.data;
    if (!diagram) return;

    // Роль определяет режим (VIEWER — read-only); ошибки метаданных доступа не критичны.
    if (diagram.projectId) {
      const accessSettled =
        workspaceQuery.isSuccess ||
        projectQuery.isError ||
        workspaceQuery.isError;
      if (!accessSettled) return;
    }

    const role = workspaceQuery.data?.role;
    const canEdit = role ? canCreateDiagram(role) : true;

    syncedRef.current = syncKey;
    setEditable(canEdit);
    setTitle(diagram.title);
    setDiagramMeta(toDiagramMeta(diagram));
    replaceBoard(
      diagram.nodes,
      diagram.edges.map((edge) => ({
        ...edge,
        data: { ...edge.data, editable: canEdit },
      })),
    );
    setLoadState('ready');
  }, [
    syncKey,
    diagramId,
    diagramQuery.data,
    diagramQuery.isError,
    projectQuery.isError,
    workspaceQuery.isSuccess,
    workspaceQuery.isError,
    workspaceQuery.data,
    replaceBoard,
  ]);

  const access: AccessMeta = {
    workspaceName: workspaceQuery.data?.name,
    projectName: projectQuery.data?.name,
    role: workspaceQuery.data?.role,
  };

  const presetsSettled =
    (presetsQuery.isSuccess || presetsQuery.isError) &&
    (categoriesQuery.isSuccess || categoriesQuery.isError);
  const presetsError = presetsQuery.isError
    ? getFriendlyErrorMessage(presetsQuery.error)
    : categoriesQuery.isError
      ? getFriendlyErrorMessage(categoriesQuery.error)
      : '';

  return {
    loadState,
    loadIssue: classifyLoadIssue(diagramQuery.error),
    retryingLoad: diagramQuery.isFetching,
    retryLoad: () => void diagramQuery.refetch(),
    diagramMeta,
    setDiagramMeta,
    title,
    setTitle,
    editable,
    access,
    project: projectQuery.data ?? null,
    workspaceId,
    projectDiagrams: diagramsListQuery.data ?? [],
    presets: presetsQuery.data ?? [],
    categories: categoriesQuery.data ?? [],
    patterns: patternsQuery.data ?? [],
    patternsLoaded: patternsQuery.isSuccess || patternsQuery.isError,
    patternsError: patternsQuery.isError
      ? getFriendlyErrorMessage(patternsQuery.error)
      : '',
    retryPatterns: () => void patternsQuery.refetch(),
    presetsLoaded:
      loadState !== 'loading' && (workspaceId ? presetsSettled : true),
    presetsError,
    retryPresets: () => {
      void Promise.all([presetsQuery.refetch(), categoriesQuery.refetch()]);
    },
  };
}

export type EditorData = ReturnType<typeof useEditorData>;
