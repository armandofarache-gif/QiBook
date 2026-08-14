# Accessibility

> Status: living document. Target is **WCAG 2.1 Level AA** and relevant Israeli
> accessibility requirements, **subject to professional verification before
> launch** (spec §20). No compliance is claimed yet.

## Goals

- Full RTL Hebrew layout across all screens.
- Screen-reader support: VoiceOver (iOS), TalkBack (Android), and web SR support.
- Accessible names for all controls; logical focus order; visible focus.
- Dynamic text scaling and sufficient color contrast; never rely on color alone.
- Adequate touch-target sizes and accessible form errors with persistent labels.
- Full keyboard support in the admin interface; skip-to-content; correct heading
  hierarchy; accessible modals and calendar navigation.
- Reduced-motion support; no flashing content.
- Published Accessibility Statement and a way to report accessibility problems.

## Testing (planned)

Automated (axe/lint) and manual testing covering VoiceOver, TalkBack, keyboard
navigation, text scaling, contrast, focus management, RTL, error messages,
calendar navigation, forms, dialogs, and reduced motion (spec §32.4).

## RTL checklist

Buttons, icons, form fields, calendars, navigation, error messages, phone
numbers, dates, mixed Hebrew/English text, modal dialogs, and dropdown menus.

Detailed component-level guidance is produced in **Phase 1.5 (UX/UI design)**.
