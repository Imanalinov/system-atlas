// Подмодуль diagrams: Отвечает за подтверждение потери локальных правок после сбоя сохранения.

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { useEditorStore } from '@/directions/diagrams/editor/model/editorStore';

export type SaveRecoveryAction = 'reload' | 'leave';

type SaveRecoveryDialogProps = {
  action: SaveRecoveryAction;
  workspaceId?: string;
  onClose: () => void;
};

export function SaveRecoveryDialog({
  action,
  workspaceId,
  onClose,
}: SaveRecoveryDialogProps) {
  const { t } = useTranslation('diagrams');
  const navigate = useNavigate();

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={
        action === 'reload'
          ? t('editor.reloadConfirmTitle')
          : t('editor.leaveAfterAccessLossTitle')
      }
      description={t('editor.recoveryLosesChanges')}
      confirmLabel={
        action === 'reload'
          ? t('editor.reloadDiagram')
          : t('editor.backToProjects')
      }
      destructive
      onConfirm={async () => {
        useEditorStore.getState().markSaved();
        if (action === 'reload') {
          window.location.reload();
          return;
        }
        navigate(
          workspaceId ? `/main/workspaces/${workspaceId}/projects` : '/',
        );
      }}
    />
  );
}
