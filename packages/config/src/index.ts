/**
 * Shared configuration constants for QiBook.
 *
 * Kept intentionally small in Phase 1. Environment parsing lives close to each
 * app; values that must be identical across apps belong here.
 */

/** Canonical display timezone for the clinic (spec §9.2). */
export const DEFAULT_TIMEZONE = 'Asia/Jerusalem';

/** Supported user-facing locales. Hebrew is the default (spec §19.2). */
export const SUPPORTED_LOCALES = ['he', 'en'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

/** Default user-facing locale. */
export const DEFAULT_LOCALE: SupportedLocale = 'he';
