// Подмодуль diagrams: Отвечает за создание workspace-пресета прямо из редактора диаграммы.

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { createBlockPreset } from '@/directions/diagrams/block-presets/api/blockPresets';
import {
  createEmptyPresetDraft,
  presetDraftToPayload,
  validatePresetDraft,
} from '@/directions/diagrams/block-presets/model/blockPresetDraft';
import type {
  BlockPreset,
  BlockPresetCategory,
} from '@/directions/diagrams/block-presets/model/types';
import { BlockPresetEditor } from './BlockPresetEditor';

type CreateBlockPresetDialogProps = {
  workspaceId: string;
  categories: BlockPresetCategory[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (preset: BlockPreset) => void;
};

export function CreateBlockPresetDialog({
  workspaceId,
  categories,
  open,
  onOpenChange,
  onCreated,
}: CreateBlockPresetDialogProps) {
  const { t } = useTranslation('diagrams');
  const [draft, setDraft] = useState(createEmptyPresetDraft);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const resetAndClose = () => {
    setDraft(createEmptyPresetDraft());
    setError('');
    onOpenChange(false);
  };

  const save = async () => {
    const validationKey = validatePresetDraft(draft);
    if (validationKey) {
      setError(t(validationKey));
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const created = await createBlockPreset(workspaceId, {
        ...presetDraftToPayload(draft),
        categoryId: draft.categoryId ?? undefined,
      });
      // Create-ответ не содержит per-user relation; новый пресет ещё не в избранном.
      onCreated({ ...created, isFavorite: false });
      resetAndClose();
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isSaving) return;
        if (nextOpen) {
          onOpenChange(true);
        } else {
          resetAndClose();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t('presets.createDialogTitle')}</DialogTitle>
          <DialogDescription>
            {t('presets.createDialogDescription')}
          </DialogDescription>
        </DialogHeader>

        <StatusMessage message={error} tone="error" />

        <BlockPresetEditor
          draft={draft}
          categories={categories}
          isSaving={isSaving}
          onChange={setDraft}
          onSubmit={save}
          onCancel={resetAndClose}
          submitLabel={t('presets.createAndAdd')}
        />
      </DialogContent>
    </Dialog>
  );
}
