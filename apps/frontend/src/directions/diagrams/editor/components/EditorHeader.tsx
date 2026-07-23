// Подмодуль diagrams: Отвечает за компактную шапку редактора: breadcrumb, autosave, share и вторичные действия.

import {
  ChevronLeft,
  Globe2,
  Lock,
  MoreHorizontal,
  Moon,
  Redo2,
  Save,
  Settings,
  Sun,
  Undo2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/popover';
import { useTheme } from '@/shared/ui/theme-provider';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';
import type { AccessMeta } from '@/directions/diagrams/editor/hooks/useEditorData';

type EditorHeaderProps = {
  workspaceId?: string;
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
  workspaceId,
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
  const { resolvedTheme, setTheme } = useTheme();
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);
  const isDark = resolvedTheme === 'dark';
  const projectsHref = workspaceId
    ? `/main/workspaces/${workspaceId}/projects`
    : '/';

  return (
    <header className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-3 py-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <div className="flex min-w-0 items-center gap-1">
        <Button variant="ghost" size="icon" asChild>
          <Link to={projectsHref} aria-label={t('editor.backToProjects')}>
            <ChevronLeft />
          </Link>
        </Button>
        {access.projectName ? (
          <>
            <span className="text-muted-foreground hidden max-w-36 truncate text-xs sm:inline">
              {access.projectName}
            </span>
            <span className="text-muted-foreground hidden text-xs sm:inline">
              /
            </span>
          </>
        ) : null}
        <Input
          aria-label={t('editor.titleAria')}
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          className="h-8 min-w-28 max-w-xs border-transparent bg-transparent px-2 font-medium hover:border-input focus-visible:border-ring"
          disabled={!editable}
        />
      </div>

      <div className="hidden min-w-0 justify-self-center md:block">
        {error ? (
          <span
            className="text-destructive block max-w-[18rem] truncate text-xs"
            title={error}
          >
            {error}
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">{status}</span>
        )}
      </div>

      <div className="flex items-center justify-end gap-2">
        {!editable ? (
          <span className="text-muted-foreground hidden items-center gap-1.5 text-xs sm:flex">
            <Lock className="size-3.5" />
            {t('editor.readOnly')}
          </span>
        ) : null}
        {canPublish ? (
          <Button
            variant={published ? 'secondary' : 'default'}
            size="sm"
            onClick={onOpenPublish}
          >
            <Globe2 />
            {t('editor.share')}
          </Button>
        ) : null}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              type="button"
              aria-label={t('editor.moreActions')}
            >
              <MoreHorizontal />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-1">
            {editable ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="w-full justify-start"
                  onClick={undo}
                  disabled={!canUndo}
                >
                  <Undo2 />
                  {t('editor.undo')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="w-full justify-start"
                  onClick={redo}
                  disabled={!canRedo}
                >
                  <Redo2 />
                  {t('editor.redo')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="w-full justify-start"
                  onClick={onSave}
                  disabled={saving}
                >
                  <Save />
                  {t('editor.save')}
                </Button>
              </>
            ) : null}
            {showProjectSettings ? (
              <Button
                variant="ghost"
                size="sm"
                type="button"
                className="w-full justify-start"
                onClick={onOpenProjectSettings}
              >
                <Settings />
                {t('editor.projectSettingsAria')}
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className="w-full justify-start"
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
            >
              {isDark ? <Sun /> : <Moon />}
              {isDark ? t('editor.lightTheme') : t('editor.darkTheme')}
            </Button>
          </PopoverContent>
        </Popover>
        <span className="sr-only" aria-live="polite">
          {error || status}
        </span>
      </div>
    </header>
  );
}
