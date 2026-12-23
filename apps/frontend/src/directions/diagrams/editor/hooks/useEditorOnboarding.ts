// Подмодуль diagrams: Отвечает за подсказку на пустом холсте: показана один раз, решение хранится в браузере.

import { useCallback, useState } from 'react';

const EDITOR_ONBOARDING_KEY = 'diagrams:editor:onboarding-complete';

export function useEditorOnboarding(emptyEditableBoard: boolean) {
  const [onboardingComplete, setOnboardingComplete] = useState(
    () => localStorage.getItem(EDITOR_ONBOARDING_KEY) === '1',
  );

  const completeOnboarding = useCallback(() => {
    localStorage.setItem(EDITOR_ONBOARDING_KEY, '1');
    setOnboardingComplete(true);
  }, []);

  return {
    showOnboarding: emptyEditableBoard && !onboardingComplete,
    completeOnboarding,
  };
}
