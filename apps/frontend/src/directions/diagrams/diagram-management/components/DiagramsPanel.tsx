// Подмодуль diagrams: Отвечает за секцию Diagrams редактора: список диаграмм проекта, создание,
// переименование и удаление через контекст-меню (server-state — TanStack Query).

import { useQueryClient } from '@tanstack/react-query';
import { FilePlus2, FileText, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { cn } from '@/shared/lib/utils';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/shared/ui/context-menu';
import { RenameDialog } from '@/shared/ui/RenameDialog';
import { diagramsKeys } from '@/directions/diagrams/core/api/queryKeys';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import {
  createDiagram as createDiagramRequest,
  deleteDiagram as deleteDiagramRequest,
  renameDiagram as renameDiagramRequest,
} from '../api/diagrams';
import type { DiagramSummary } from '../model/types';

type DiagramsPanelProps = {
  projectId: string;
  currentDiagramId?: string;
  editable: boolean;
  diagrams: DiagramSummary[];
  // Открытая диаграмма переименована — синхронизировать заголовок шапки и optimistic-lock мету
  // (rename меняет updatedAt на сервере, иначе следующий save получит ложный 409).
  onCurrentRenamed: (diagram: DiagramSummary) => void;
  onError: (message: string) => void;
};

export function DiagramsPanel({
  projectId,
  currentDiagramId,
  editable,
  diagrams,
  onCurrentRenamed,
  onError,
}: DiagramsPanelProps) {
  const { t } = useTranslation(['diagrams', 'common']);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Контекст-меню по диаграмме: переименование и удаление.
  const [renameDiagram, setRenameDiagram] = useState<DiagramSummary | null>(
    null,
  );
  const [deleteDiagram, setDeleteDiagram] = useState<DiagramSummary | null>(
    null,
  );

  const invalidateList = () =>
    queryClient.invalidateQueries({ queryKey: diagramsKeys.list(projectId) });

  // Создаёт новую диаграмму в текущем проекте и открывает её в редакторе.
  const createDiagram = async () => {
    onError('');
    try {
      const created = await createDiagramRequest(projectId, {
        name: `Untitled ${diagrams.length + 1}`,
      });
      await invalidateList();
      navigate(`/diagrams/editor/${created.id}`);
    } catch (caught) {
      onError(getFriendlyErrorMessage(caught));
    }
  };

  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between px-1">
        <p className="text-muted-foreground font-mono text-[11px] font-medium tracking-wider uppercase">
          {t('editor.diagrams')}
        </p>
        {editable ? (
          <button
            type="button"
            onClick={createDiagram}
            aria-label={t('editor.newDiagram')}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <FilePlus2 className="size-3.5" />
          </button>
        ) : null}
      </div>
      {/* modal=false: цепочка ContextMenu→Dialog иначе оставляет pointer-events:none на body. */}
      {diagrams.map((item) => (
        <ContextMenu key={item.id} modal={false}>
          <ContextMenuTrigger asChild>
            <button
              type="button"
              onClick={() => navigate(`/diagrams/editor/${item.id}`)}
              className={cn(
                'flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                item.id === currentDiagramId
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent/50',
              )}
            >
              <FileText className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
            </button>
          </ContextMenuTrigger>
          {editable ? (
            <ContextMenuContent>
              <ContextMenuItem onSelect={() => setRenameDiagram(item)}>
                <Pencil />
                {t('common:action.rename')}
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem
                variant="destructive"
                onSelect={() => setDeleteDiagram(item)}
              >
                <Trash2 />
                {t('editor.deleteTitle')}
              </ContextMenuItem>
            </ContextMenuContent>
          ) : null}
        </ContextMenu>
      ))}

      {renameDiagram ? (
        <RenameDialog
          open={renameDiagram !== null}
          onOpenChange={(open) => {
            if (!open) setRenameDiagram(null);
          }}
          title={t('editor.renameTitle')}
          label={t('common:field.name')}
          initialValue={renameDiagram.name}
          onSubmit={async (name) => {
            const updated = await renameDiagramRequest(renameDiagram.id, name);
            await invalidateList();
            if (renameDiagram.id === currentDiagramId) {
              onCurrentRenamed(updated);
            }
          }}
        />
      ) : null}

      {deleteDiagram ? (
        <ConfirmDialog
          open={deleteDiagram !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteDiagram(null);
          }}
          title={t('editor.deleteTitle')}
          description={t('editor.deleteDescription')}
          confirmLabel={t('editor.deleteTitle')}
          busyLabel={t('editor.deleting')}
          destructive
          onConfirm={async () => {
            await deleteDiagramRequest(deleteDiagram.id);
            // Если удалили открытую диаграмму — переключаемся на соседнюю или сразу создаём
            // пустую замену: пользователь с write-доступом не остаётся на удалённом URL.
            // Контент удалён на сервере, поэтому dirty снимается: guard не должен блокировать уход.
            if (deleteDiagram.id === currentDiagramId) {
              useEditorStore.getState().markSaved();
              const remaining = diagrams.filter(
                (item) => item.id !== deleteDiagram.id,
              );
              const target =
                remaining[0] ??
                (await createDiagramRequest(projectId, {
                  name: 'Untitled 1',
                }));
              await invalidateList();
              navigate(`/diagrams/editor/${target.id}`);
              return;
            }
            await invalidateList();
          }}
        />
      ) : null}
    </div>
  );
}
