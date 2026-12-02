import { LanguageCode } from '@/types/japa';
import { en, TranslationKey } from './en';
import { hi } from './hi';
import { kn } from './kn';
import { ml } from './ml';
import { ta } from './ta';
import { te } from './te';

const dictionaries: Record<LanguageCode, Record<TranslationKey, string>> = {
  en,
  hi,
  te,
  ta,
  kn,
  ml,
};

export function translate(
  language: LanguageCode,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = dictionaries[language] ?? en;
  let text = dict[key] ?? en[key] ?? key;

  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replace(new RegExp(`{{\\s*${k}\\s*}}`, 'g'), String(v));
    }
  }
  return text;
}

export type { TranslationKey };
