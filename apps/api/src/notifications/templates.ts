import type { NotificationType } from './entities';

export interface RenderedMessage {
  subject?: string;
  body: string;
}

export interface TemplateContext {
  startAt?: string;
  endAt?: string;
  previousStartAt?: string;
  timezone?: string;
  expiresAt?: string;
}

const DEFAULT_TIMEZONE = 'Asia/Jerusalem';

/** Format an instant as a localized date+time in the given timezone. */
function formatDateTime(iso: string | undefined, locale: string, timezone?: string): string {
  if (!iso) return '';
  const tag = locale === 'he' ? 'he-IL' : 'en-GB';
  return new Intl.DateTimeFormat(tag, {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: timezone ?? DEFAULT_TIMEZONE,
  }).format(new Date(iso));
}

/**
 * Localized transactional message templates (Hebrew default, English
 * fallback). Kept intentionally simple; richer per-clinic templating is future
 * work. Templates never include secrets or free-text medical notes.
 */
export function renderTemplate(
  type: NotificationType,
  locale: string,
  context: TemplateContext,
): RenderedMessage {
  const lang = locale === 'en' ? 'en' : 'he';
  const when = formatDateTime(context.startAt, lang, context.timezone);
  const previous = formatDateTime(context.previousStartAt, lang, context.timezone);
  const until = formatDateTime(context.expiresAt, lang, context.timezone);

  if (lang === 'he') {
    switch (type) {
      case 'appointment_confirmation':
        return { subject: 'התור שלך אושר', body: `התור שלך נקבע ל-${when}. נתראה!` };
      case 'appointment_cancelled':
        return { subject: 'התור שלך בוטל', body: `התור שהיה קבוע ל-${when} בוטל.` };
      case 'appointment_rescheduled':
        return {
          subject: 'התור שלך עודכן',
          body: `התור שלך הועבר מ-${previous} ל-${when}.`,
        };
      case 'waiting_list_offer':
        return {
          subject: 'התפנה תור מוקדם יותר',
          body: `התפנה תור ל-${when}. יש לאשר עד ${until} כדי לשריין אותו.`,
        };
    }
  }

  switch (type) {
    case 'appointment_confirmation':
      return {
        subject: 'Your appointment is confirmed',
        body: `Your appointment is set for ${when}. See you then!`,
      };
    case 'appointment_cancelled':
      return {
        subject: 'Your appointment was cancelled',
        body: `Your appointment on ${when} has been cancelled.`,
      };
    case 'appointment_rescheduled':
      return {
        subject: 'Your appointment was rescheduled',
        body: `Your appointment moved from ${previous} to ${when}.`,
      };
    case 'waiting_list_offer':
      return {
        subject: 'An earlier appointment is available',
        body: `A slot opened at ${when}. Confirm by ${until} to secure it.`,
      };
  }
}
