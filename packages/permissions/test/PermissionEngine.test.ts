import { describe, it, expect } from 'vitest';
import { PermissionEngine } from '../src/PermissionEngine.js';
import { ForbiddenError } from '@conduit/shared';

describe('PermissionEngine', () => {
  const engine = new PermissionEngine();

  const adminUser = {
    userId: 'user_admin',
    role: 'admin' as const,
    organizationId: 'org_1',
  };

  const viewerUser = {
    userId: 'user_viewer',
    role: 'viewer' as const,
    organizationId: 'org_1',
  };

  describe('check', () => {
    it('allows admin to execute workflows', () => {
      expect(engine.check(adminUser, 'workflow:execute')).toBe(true);
    });

    it('denies viewer from executing workflows', () => {
      expect(engine.check(viewerUser, 'workflow:execute')).toBe(false);
    });

    it('allows developer to create workflows', () => {
      const developer = { userId: 'u1', role: 'developer' as const, organizationId: 'org_1' };
      expect(engine.check(developer, 'workflow:create')).toBe(true);
    });

    it('applies deny policy over role permissions', () => {
      const denyPolicy = {
        id: 'policy_1',
        name: 'Block execute',
        effect: 'deny' as const,
        permissions: ['workflow:execute' as const],
        conditions: [{ field: 'organizationId', operator: 'eq' as const, value: 'org_1' }],
      };

      expect(engine.check(adminUser, 'workflow:execute', [denyPolicy])).toBe(false);
    });
  });

  describe('assertPermission', () => {
    it('does not throw for allowed permission', () => {
      expect(() => engine.assertPermission(adminUser, 'workflow:execute')).not.toThrow();
    });

    it('throws ForbiddenError for denied permission', () => {
      expect(() => engine.assertPermission(viewerUser, 'workflow:execute')).toThrow(ForbiddenError);
    });
  });

  describe('getEffectivePermissions', () => {
    it('returns all admin permissions', () => {
      const perms = engine.getEffectivePermissions(adminUser);
      expect(perms.length).toBeGreaterThan(10);
    });
  });
});
