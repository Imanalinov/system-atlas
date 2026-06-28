// Отвечает за кнопку переключения языка интерфейса (EN ↔ RU).

import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';

export function LanguageToggle() {
  const { i18n, t } = useTranslation('common');
  const isRu = i18n.resolvedLanguage === 'ru';

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isRu ? t('language.toggleToEn') : t('language.toggleToRu')}
      onClick={() => void i18n.changeLanguage(isRu ? 'en' : 'ru')}
    >
      <span className="text-xs font-medium">{isRu ? 'RU' : 'EN'}</span>
    </Button>
  );
}
