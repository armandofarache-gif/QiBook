/**
 * Design tokens for QiBook — Phase 1.5 (UX/UI design).
 *
 * Single source of truth for the visual language shared by the patient app
 * (Flutter) and the admin web app (Next.js). Values are framework-agnostic and
 * can be consumed directly in TypeScript or exported to CSS variables via
 * {@link cssVariables}.
 *
 * Brand direction: calm, clean, professional, minimal. No medical or healing
 * imagery/claims. A single balanced primary ("Qi teal") on a warm neutral
 * ("stone") base. All text/background pairings target WCAG 2.1 AA contrast.
 * Hebrew-first typography with strong RTL support.
 */

/** Brand & neutral color ramps (50 = lightest, 900 = darkest). */
export const palette = {
  /** Primary brand ramp — a calm, balanced teal evoking "Qi"/vitality. */
  primary: {
    50: '#ECF6F4',
    100: '#CFE9E4',
    200: '#A6D5CC',
    300: '#6FBAAD',
    400: '#3E9C8D',
    500: '#1F7A6C',
    600: '#176458',
    700: '#124E45',
    800: '#0E3E37',
    900: '#0A2E29',
  },
  /** Warm neutral ramp ("stone") — paper, surfaces, borders, and text. */
  stone: {
    50: '#FAF9F6',
    100: '#F3F1EC',
    200: '#E7E3DA',
    300: '#D5CFC2',
    400: '#B3AA98',
    500: '#8C8271',
    600: '#6B6252',
    700: '#4E4739',
    800: '#332E24',
    900: '#1F1B15',
  },
  /** Warm sand accent — used sparingly for highlights, never for primary CTAs. */
  accent: {
    50: '#FBF3E8',
    100: '#F5E1C6',
    200: '#EAC38C',
    300: '#DDA254',
    400: '#C98A2B',
    500: '#A9721F',
    600: '#875A17',
  },
  /** Absolute values. */
  white: '#FFFFFF',
  black: '#100E0A',
} as const;

/**
 * Semantic color roles. Prefer these in components over raw ramp values so the
 * palette can evolve without touching component code.
 */
export const colors = {
  brand: palette.primary[500],
  brandStrong: palette.primary[700],
  brandSoft: palette.primary[50],

  /** Page background and layered surfaces. */
  background: palette.stone[50],
  surface: palette.white,
  surfaceMuted: palette.stone[100],
  surfaceInset: palette.stone[200],

  /** Borders and dividers. */
  border: palette.stone[300],
  borderStrong: palette.stone[400],

  /** Text roles. */
  textStrong: palette.stone[900],
  text: palette.stone[800],
  textMuted: palette.stone[600],
  textSubtle: palette.stone[500],
  textOnBrand: palette.white,
  textOnAccent: palette.stone[900],

  /** Interactive focus ring. */
  focusRing: palette.primary[400],

  /** Status roles (AA on light surfaces). */
  success: '#2E7D5B',
  successSoft: '#E4F1EB',
  warning: '#B7791F',
  warningSoft: '#FBF0DC',
  danger: '#B4372A',
  dangerSoft: '#F7E5E2',
  info: palette.primary[600],
  infoSoft: palette.primary[50],
} as const;

/** Typography. Hebrew-first families with Latin + system fallbacks. */
export const typography = {
  fontFamily: {
    /** UI/body — Assistant is a clean, highly legible Hebrew+Latin sans. */
    sans: "'Assistant', 'Heebo', 'Segoe UI', system-ui, -apple-system, 'Noto Sans Hebrew', sans-serif",
    /** Display/headings — Rubik gives headings a friendly, rounded character. */
    display: "'Rubik', 'Assistant', 'Segoe UI', system-ui, sans-serif",
    /** Tabular data (times, IDs). */
    mono: "'IBM Plex Mono', 'SFMono-Regular', 'Menlo', monospace",
  },
  /** Type scale in rem (base 16px). */
  fontSize: {
    xs: '0.75rem', // 12
    sm: '0.8125rem', // 13
    base: '0.9375rem', // 15
    md: '1rem', // 16
    lg: '1.125rem', // 18
    xl: '1.375rem', // 22
    '2xl': '1.75rem', // 28
    '3xl': '2.25rem', // 36
  },
  fontWeight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    tight: 1.2,
    snug: 1.35,
    normal: 1.5,
    relaxed: 1.65,
  },
  letterSpacing: {
    tight: '-0.01em',
    normal: '0',
    wide: '0.04em',
  },
} as const;

/** Spacing scale (4px base). */
export const spacing = {
  0: '0',
  1: '0.25rem', // 4
  2: '0.5rem', // 8
  3: '0.75rem', // 12
  4: '1rem', // 16
  5: '1.25rem', // 20
  6: '1.5rem', // 24
  8: '2rem', // 32
  10: '2.5rem', // 40
  12: '3rem', // 48
  16: '4rem', // 64
} as const;

/** Corner radii. RTL-safe (logical, symmetric). */
export const radius = {
  none: '0',
  sm: '6px',
  md: '10px',
  lg: '14px',
  xl: '20px',
  pill: '999px',
} as const;

/** Elevation shadows — soft and low-contrast to match the calm aesthetic. */
export const shadow = {
  none: 'none',
  sm: '0 1px 2px rgba(31, 27, 21, 0.06), 0 1px 1px rgba(31, 27, 21, 0.04)',
  md: '0 4px 12px rgba(31, 27, 21, 0.08), 0 1px 3px rgba(31, 27, 21, 0.05)',
  lg: '0 12px 28px rgba(31, 27, 21, 0.12), 0 2px 6px rgba(31, 27, 21, 0.06)',
  focus: `0 0 0 3px ${colors.focusRing}55`,
} as const;

/** Minimum touch target (accessibility). */
export const sizing = {
  touchTargetMin: '44px',
  iconSm: '18px',
  iconMd: '22px',
  iconLg: '28px',
} as const;

/** Motion. Respect prefers-reduced-motion at the component layer. */
export const motion = {
  duration: {
    fast: '120ms',
    base: '200ms',
    slow: '320ms',
  },
  easing: {
    standard: 'cubic-bezier(0.2, 0, 0, 1)',
    emphasized: 'cubic-bezier(0.2, 0, 0, 1)',
  },
} as const;

/** Responsive breakpoints (min-width), primarily for the admin web app. */
export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
} as const;

/** Z-index scale. */
export const zIndex = {
  base: 0,
  sticky: 100,
  overlay: 500,
  modal: 600,
  toast: 700,
} as const;

/** The complete token set. */
export const tokens = {
  palette,
  colors,
  typography,
  spacing,
  radius,
  shadow,
  sizing,
  motion,
  breakpoints,
  zIndex,
} as const;

export type Tokens = typeof tokens;

/**
 * Flattens a subset of the tokens into CSS custom properties (kebab-cased,
 * prefixed with `--qb-`). Useful for injecting a `:root` block in web apps.
 *
 * @example
 * const vars = cssVariables();
 * // { '--qb-color-brand': '#1F7A6C', '--qb-space-4': '1rem', ... }
 */
export function cssVariables(): Record<string, string> {
  const vars: Record<string, string> = {};

  for (const [key, value] of Object.entries(colors)) {
    vars[`--qb-color-${kebab(key)}`] = value;
  }
  for (const [key, value] of Object.entries(spacing)) {
    vars[`--qb-space-${key}`] = value;
  }
  for (const [key, value] of Object.entries(radius)) {
    vars[`--qb-radius-${key}`] = value;
  }
  for (const [key, value] of Object.entries(shadow)) {
    vars[`--qb-shadow-${key}`] = value;
  }
  vars['--qb-font-sans'] = typography.fontFamily.sans;
  vars['--qb-font-display'] = typography.fontFamily.display;
  vars['--qb-font-mono'] = typography.fontFamily.mono;
  for (const [key, value] of Object.entries(typography.fontSize)) {
    vars[`--qb-text-${key}`] = value;
  }

  return vars;
}

function kebab(input: string): string {
  return input.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}
