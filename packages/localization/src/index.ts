import he from './locales/he.json';
import en from './locales/en.json';

/**
 * Locale resources for QiBook. Hebrew is the default; English is prepared for
 * future localization (spec §19.2). User-facing text must live here, never
 * hardcoded in components.
 */
export const locales = { he, en } as const;

export type LocaleKey = keyof typeof locales;
export const DEFAULT_LOCALE: LocaleKey = 'he';
