/**
 * Application roles for QiBook's role-based access control (RBAC).
 *
 * The MVP actively uses `Patient` and `Admin`. `Staff` and `SuperAdmin` are
 * defined now so the permission model can support them later without a
 * migration of the role vocabulary (spec §4).
 */
export enum Role {
  Patient = 'patient',
  Admin = 'admin',
  /** Reserved for future activation; not granted in the MVP. */
  Staff = 'staff',
  /** Restricted technical role; no unrestricted access to patient data. */
  SuperAdmin = 'super_admin',
}

/** All known roles as a readonly list. */
export const ALL_ROLES: readonly Role[] = Object.freeze([
  Role.Patient,
  Role.Admin,
  Role.Staff,
  Role.SuperAdmin,
]);

/** Type guard: is the given value one of the known roles? */
export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ALL_ROLES as readonly string[]).includes(value);
}
