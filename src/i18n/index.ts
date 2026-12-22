import { en } from './en';
import { ne } from './ne';
import type { TranslationDictionary } from './types';
import type { LanguageCode } from '../utils/storage';

export const DICTIONARIES: Record<LanguageCode, TranslationDictionary> = {
  en,
  ne,
};

export function getDictionary(language: LanguageCode): TranslationDictionary {
  return DICTIONARIES[language] ?? en;
}

export function formatIsoDate(isoDate: string, language: LanguageCode): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  const locale = language === 'ne' ? 'ne-NP' : 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export type { TranslationDictionary };
