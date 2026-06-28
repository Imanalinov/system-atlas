// Отвечает за диалог подтверждения действия (например, удаления); переиспользуется в разных местах.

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
import { StatusMessage } from '@/shared/ui/StatusMessage';

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  busyLabel?: string;
  destructive?: boolean;
  // Выполняет действие; при ошибке промис должен реджектиться.
  onConfirm: () => Promise<void>;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  busyLabel,
  destructive = false,
  onConfirm,
}: ConfirmDialogProps) {
  const { t } = useTranslation('common');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setError('');
    }
  }, [open]);

  const confirm = async () => {
    setError('');
    setIsBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
      setIsBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>

        <StatusMessage message={error} tone="error" />

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={isBusy}>
              {t('action.cancel')}
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            disabled={isBusy}
            onClick={confirm}
          >
            {isBusy
              ? (busyLabel ?? t('action.working'))
              : (confirmLabel ?? t('action.confirm'))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
