/** Mapping helpers between Prisma `DateTime` columns and the plain entity shapes. */

/** Nullable Date -> ISO string | undefined. */
export function isoOrUndef(value: Date | null): string | undefined {
  return value ? value.toISOString() : undefined;
}

/** Nullable Date -> epoch ms | undefined. */
export function msOrUndef(value: Date | null): number | undefined {
  return value ? value.getTime() : undefined;
}

/** ISO string | undefined -> Date | null (for Prisma writes). */
export function dateFromIso(value: string | undefined): Date | null {
  return value ? new Date(value) : null;
}

/** epoch ms | undefined -> Date | null (for Prisma writes). */
export function dateFromMs(value: number | undefined): Date | null {
  return value === undefined ? null : new Date(value);
}

/** "YYYY-MM-DD" -> midnight-UTC Date (for Prisma `@db.Date` writes). */
export function dateOnlyToDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** "YYYY-MM-DD" | undefined -> Date | null (for Prisma `@db.Date` writes). */
export function dateOnlyOrNull(value: string | undefined): Date | null {
  return value ? dateOnlyToDate(value) : null;
}

/** Prisma `@db.Date` Date -> "YYYY-MM-DD" string. */
export function dateToDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Prisma nullable `@db.Date` Date -> "YYYY-MM-DD" | undefined. */
export function dateOnlyOrUndef(value: Date | null): string | undefined {
  return value ? dateToDateOnly(value) : undefined;
}
