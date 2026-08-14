/**
 * Normalize an Israeli mobile number to E.164 (`+9725XXXXXXXX`). Accepts local
 * `05XXXXXXXX` or already-E.164 input. Assumes DTO validation already ran.
 */
export function normalizeIsraeliPhone(input: string): string {
  const trimmed = input.trim();
  if (trimmed.startsWith('+972')) return trimmed;
  if (trimmed.startsWith('05')) return `+972${trimmed.slice(1)}`;
  return trimmed;
}
