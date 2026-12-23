// Подмодуль diagrams: Отвечает за подсказку на пустом холсте: шаблон, первый блок или чистый лист.

import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';

type EditorOnboardingProps = {
  onUseTemplate: () => void;
  onAddBlock: () => void;
  onStartBlank: () => void;
};

export function EditorOnboarding({
  onUseTemplate,
  onAddBlock,
  onStartBlank,
}: EditorOnboardingProps) {
  const { t } = useTranslation('diagrams');

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
      <div className="bg-background/95 pointer-events-auto grid max-w-sm justify-items-center gap-3 rounded-lg border p-5 text-center shadow-lg backdrop-blur">
        <div className="grid gap-1">
          <strong className="font-medium">{t('editor.onboardingTitle')}</strong>
          <p className="text-muted-foreground text-sm">
            {t('editor.onboardingCanvasDescription')}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" size="sm" onClick={onUseTemplate}>
            {t('editor.useTemplate')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAddBlock}
          >
            {t('editor.addFirstBlock')}
          </Button>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onStartBlank}>
          {t('editor.startBlank')}
        </Button>
      </div>
    </div>
  );
}
