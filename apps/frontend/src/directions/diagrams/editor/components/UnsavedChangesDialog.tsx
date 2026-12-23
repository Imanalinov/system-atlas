// Подмодуль diagrams: Отвечает за подтверждение ухода с несохранёнными изменениями (внутренняя навигация).

import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Blocker } from 'react-router';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';

type UnsavedChangesDialogProps = {
  blocker: Blocker;
};

export function UnsavedChangesDialog({ blocker }: UnsavedChangesDialogProps) {
  const { t } = useTranslation('diagrams');
  // Уже вызвали blocker.proceed() — не дать закрытию диалога вызвать ещё и reset().
  const blockerProceededRef = useRef(false);

  if (blocker.state !== 'blocked') {
    return null;
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (open) return;
        // Закрытие после proceed() — не сбрасывать: навигация уже идёт.
        if (blockerProceededRef.current) {
          blockerProceededRef.current = false;
          return;
        }
        blocker.reset?.();
      }}
      title={t('editor.unsavedTitle')}
      description={t('editor.unsavedDescription')}
      confirmLabel={t('editor.unsavedLeave')}
      destructive
      onConfirm={async () => {
        blockerProceededRef.current = true;
        blocker.proceed?.();
      }}
    />
  );
}
