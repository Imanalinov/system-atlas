// Отвечает за лёгкий диалог переименования (одно поле имени); переиспользуется для проекта и диаграммы.

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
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

type RenameDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  label?: string;
  initialValue: string;
  maxLength?: number;
  // Сохраняет новое имя; при ошибке промис должен реджектиться.
  onSubmit: (name: string) => Promise<void>;
};

export function RenameDialog({
  open,
  onOpenChange,
  title,
  description,
  label = 'Name',
  initialValue,
  maxLength = 120,
  onSubmit,
}: RenameDialogProps) {
  const { t } = useTranslation('common');
  const [name, setName] = useState(initialValue);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialValue);
      setError('');
    }
  }, [open, initialValue]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('validation.nameRequired'));
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      await onSubmit(trimmed);
      onOpenChange(false);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>

        <form className="grid gap-4" onSubmit={save}>
          <div className="grid gap-2">
            <Label htmlFor="rename-dialog-name">{label}</Label>
            <Input
              id="rename-dialog-name"
              autoFocus
              maxLength={maxLength}
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={isSaving}
            />
          </div>

          <StatusMessage message={error} tone="error" />

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isSaving}>
                {t('action.cancel')}
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? t('action.saving') : t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
