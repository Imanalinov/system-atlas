// Отвечает за модальное окно настроек проекта: переименование, описание, удаление.
// Переиспользуется из списка проектов workspace и из шапки редактора диаграмм.

import { Save, Trash2, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { canCreateProject, type WorkspaceRole } from '@/shared/types/roles';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { Textarea } from '@/shared/ui/textarea';
import { mainApi } from '../api';
import type { Project } from '../types';

type ProjectSettingsDialogProps = {
  project: Project;
  role?: WorkspaceRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Вызывается после успешного сохранения имени/описания.
  onUpdated?: (project: Project) => void;
  // Вызывается после успешного удаления проекта.
  onDeleted?: (project: Project) => void;
};

export function ProjectSettingsDialog({
  project,
  role,
  open,
  onOpenChange,
  onUpdated,
  onDeleted,
}: ProjectSettingsDialogProps) {
  const { t } = useTranslation(['core', 'common']);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? '');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Управляют настройками проекта только OWNER/ADMIN (как и на backend).
  const canManage = canCreateProject(role);

  // При открытии диалога синхронизируем поля с актуальными данными проекта.
  useEffect(() => {
    if (open) {
      setName(project.name);
      setDescription(project.description ?? '');
      setError('');
      setConfirmDelete(false);
    }
  }, [open, project.name, project.description]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t('projectSettings.nameRequired'));
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const updated = await mainApi.updateProject(project.id, {
        name: trimmedName,
        description: description.trim(),
      });
      onUpdated?.(updated);
      onOpenChange(false);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    setError('');
    setIsDeleting(true);
    try {
      await mainApi.deleteProject(project.id);
      onOpenChange(false);
      onDeleted?.(project);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('projectSettings.title')}</DialogTitle>
          <DialogDescription>{t('projectSettings.description')}</DialogDescription>
        </DialogHeader>

        <form className="grid gap-4" onSubmit={save}>
          <div className="grid gap-2">
            <Label htmlFor="project-settings-name">{t('common:field.name')}</Label>
            <Input
              id="project-settings-name"
              autoFocus
              maxLength={120}
              placeholder={t('projectSettings.namePlaceholder')}
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={!canManage || isSaving || isDeleting}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="project-settings-description">
              {t('projectSettings.descriptionLabel')}
            </Label>
            <Textarea
              id="project-settings-description"
              maxLength={500}
              rows={3}
              placeholder={t('projectSettings.descriptionPlaceholder')}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={!canManage || isSaving || isDeleting}
            />
          </div>

          <StatusMessage message={error} tone="error" />

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {t('common:action.cancel')}
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!canManage || isSaving || isDeleting}>
              <Save />
              {isSaving ? t('common:action.saving') : t('common:action.save')}
            </Button>
          </DialogFooter>
        </form>

        {canManage ? (
          <div className="border-destructive/30 mt-2 grid gap-3 rounded-lg border border-dashed p-4">
            <div className="flex items-center gap-2">
              <TriangleAlert className="text-destructive size-4" />
              <strong className="text-sm font-medium">{t('projectSettings.dangerZone')}</strong>
            </div>
            <p className="text-muted-foreground text-xs">
              {t('projectSettings.deleteWarning')}
            </p>
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isDeleting}
                  onClick={remove}
                >
                  <Trash2 />
                  {isDeleting ? t('projectSettings.deleting') : t('projectSettings.confirmDelete')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isDeleting}
                  onClick={() => setConfirmDelete(false)}
                >
                  {t('common:action.cancel')}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive w-fit"
                disabled={isSaving || isDeleting}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 />
                {t('projectSettings.delete')}
              </Button>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
