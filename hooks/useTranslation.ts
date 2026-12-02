import { useCallback } from 'react';
import { translate, TranslationKey } from '@/i18n';
import { useJapaStore } from '@/store/useJapaStore';

export function useTranslation() {
  const language = useJapaStore((s) => s.settings.language);
  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(language, key, params),
    [language]
  );
  return { t, language };
}
