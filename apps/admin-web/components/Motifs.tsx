/**
 * 印章 seal / "chop" mark — QiBook's brand token. The Chinese glyph 氣 ("Qi")
 * is a quiet, decorative nod to Chinese medicine and is hidden from assistive
 * tech (the adjacent wordmark carries the accessible name).
 */
export function SealMark({
  variant = 'brand',
  size = 44,
}: {
  variant?: 'brand' | 'accent';
  size?: number;
}) {
  return (
    <span
      className={variant === 'accent' ? 'seal seal-accent' : 'seal'}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5) }}
      aria-hidden="true"
    >
      氣
    </span>
  );
}

/** Five-element (Wu Xing) dots — a decorative rhythm/divider. */
export function ElementDots() {
  return (
    <span className="dots" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

/** Enso brush arc — very low-contrast hero backdrop. Decorative only. */
export function EnsoBackdrop() {
  return (
    <svg className="enso" viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M78 26 A38 38 0 1 0 82 60"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}
