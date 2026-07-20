// Подмодуль diagrams: Отвечает за шапку редактора: заголовок диаграммы, статус, undo/redo, save и настройки проекта.

import {
  Globe2,
  Hexagon,
  Lock,
  Redo2,
  Save,
  Settings,
  Undo2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { ThemeToggle } from '@/shared/ui/theme-toggle';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import type { AccessMeta } from '@/directions/diagrams/editor/hooks/useEditorData';

type EditorHeaderProps = {
  title: string;
  onTitleChange: (title: string) => void;
  editable: boolean;
  status: string;
  error: string;
  access: AccessMeta;
  saving: boolean;
  onSave: () => void;
  showProjectSettings: boolean;
  onOpenProjectSettings: () => void;
  canPublish: boolean;
  published: boolean;
  onOpenPublish: () => void;
};

export function EditorHeader({
  title,
  onTitleChange,
  editable,
  status,
  error,
  access,
  saving,
  onSave,
  showProjectSettings,
  onOpenProjectSettings,
  canPublish,
  published,
  onOpenPublish,
}: EditorHeaderProps) {
  const { t } = useTranslation('diagrams');
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);

  return (
    <header className="flex items-center gap-3 border-b px-4 py-2.5">
      <Link to="/" className="flex items-center gap-2">
        <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md">
          <Hexagon className="size-4" />
        </span>
        <span className="hidden text-sm font-semibold tracking-tight sm:inline">
          System Atlas
        </span>
      </Link>

      <Input
        aria-label={t('editor.titleAria')}
        value={title}
        onChange={(event) => onTitleChange(event.target.value)}
        className="max-w-xs"
        disabled={!editable}
      />

      {access.workspaceName ? (
        <span className="text-muted-foreground hidden text-xs md:inline">
          {access.workspaceName} · {access.projectName} · {access.role}
        </span>
      ) : null}

      <div className="ml-auto flex items-center gap-2">
        {error ? (
          <span
            className="text-destructive mr-1 max-w-[18rem] truncate text-xs"
            title={error}
          >
            {error}
          </span>
        ) : (
          <span className="text-muted-foreground mr-1 text-xs">{status}</span>
        )}
        {editable ? (
          <>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={undo}
                disabled={!canUndo}
                aria-label={t('editor.undo')}
                title={t('editor.undo')}
              >
                <Undo2 />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                type="button"
                onClick={redo}
                disabled={!canRedo}
                aria-label={t('editor.redo')}
                title={t('editor.redo')}
              >
                <Redo2 />
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={onSave}
              disabled={saving}
            >
              <Save />
              {t('editor.save')}
            </Button>
          </>
        ) : (
          <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <Lock className="size-3.5" />
            {t('editor.readOnly')}
          </span>
        )}
        {showProjectSettings ? (
          <Button
            variant="ghost"
            size="icon"
            type="button"
            aria-label={t('editor.projectSettingsAria')}
            onClick={onOpenProjectSettings}
          >
            <Settings />
          </Button>
        ) : null}
        {canPublish ? (
          <Button
            variant={published ? 'secondary' : 'default'}
            size="sm"
            onClick={onOpenPublish}
          >
            <Globe2 />
            {published ? t('publication.published') : t('publication.publish')}
          </Button>
        ) : null}
        <ThemeToggle />
      </div>
    </header>
  );
}
