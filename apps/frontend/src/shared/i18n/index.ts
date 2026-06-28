// Отвечает за инициализацию i18next: язык по умолчанию English, словари en/ru,
// выбор языка сохраняется в localStorage (без авто-детекта браузера — дефолт всегда EN).

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { en } from './locales/en';
import { ru } from './locales/ru';

export const SUPPORTED_LANGUAGES = ['en', 'ru'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_NS = 'common';

export const resources = {
  en,
  ru,
} as const;

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGES,
    defaultNS: DEFAULT_NS,
    ns: ['common', 'auth', 'core', 'diagrams'],
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
    detection: {
      // Только сохранённый выбор: первый визит = fallback (en), без navigator.
      order: ['localStorage'],
      caches: ['localStorage'],
    },
  });

export default i18n;
