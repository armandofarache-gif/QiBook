import { Role, ALL_ROLES, isRole } from './roles';

describe('Role', () => {
  it('uses stable string values', () => {
    expect(Role.Patient).toBe('patient');
    expect(Role.Admin).toBe('admin');
    expect(Role.Staff).toBe('staff');
    expect(Role.SuperAdmin).toBe('super_admin');
  });

  it('lists all roles', () => {
    expect(ALL_ROLES).toHaveLength(4);
    expect(ALL_ROLES).toContain(Role.Patient);
    expect(ALL_ROLES).toContain(Role.SuperAdmin);
  });

  describe('isRole', () => {
    it('accepts known roles', () => {
      expect(isRole('patient')).toBe(true);
      expect(isRole('super_admin')).toBe(true);
    });

    it('rejects unknown or non-string values', () => {
      expect(isRole('root')).toBe(false);
      expect(isRole(42)).toBe(false);
      expect(isRole(undefined)).toBe(false);
      expect(isRole(null)).toBe(false);
    });
  });
});
