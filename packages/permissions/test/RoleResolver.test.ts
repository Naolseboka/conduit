import { describe, it, expect } from 'vitest';
import { RoleResolver } from '../src/RoleResolver.js';

describe('RoleResolver', () => {
  const resolver = new RoleResolver();

  describe('resolvePermissions', () => {
    it('admin has all permissions', () => {
      const perms = resolver.resolvePermissions('admin');
      expect(perms).toContain('workflow:execute');
      expect(perms).toContain('org:manage');
      expect(perms).toContain('user:manage');
    });

    it('viewer has only view permissions', () => {
      const perms = resolver.resolvePermissions('viewer');
      expect(perms).toContain('workflow:view');
      expect(perms).not.toContain('workflow:execute');
      expect(perms).not.toContain('workflow:create');
    });

    it('developer has execute but not manage users', () => {
      const perms = resolver.resolvePermissions('developer');
      expect(perms).toContain('workflow:execute');
      expect(perms).not.toContain('user:manage');
    });

    it('analyst has analytics:export', () => {
      const perms = resolver.resolvePermissions('analyst');
      expect(perms).toContain('analytics:export');
      expect(perms).not.toContain('workflow:execute');
    });
  });

  describe('hasPermission', () => {
    it('returns true for valid role/permission combo', () => {
      expect(resolver.hasPermission('developer', 'workflow:create')).toBe(true);
    });

    it('returns false for invalid combo', () => {
      expect(resolver.hasPermission('viewer', 'workflow:create')).toBe(false);
    });
  });

  describe('resolveInheritedPermissions', () => {
    // NOTE: Documents the known inheritance bug (TASK-007)
    it('only inherits view permissions from parent (known bug TASK-007)', () => {
      const inherited = resolver.resolveInheritedPermissions('developer', 'child_org');
      // Developer has workflow:execute, but inherited should have it too — BUG: it doesn't
      expect(inherited).toContain('workflow:view');
      expect(inherited).not.toContain('workflow:execute'); // BUG — should be included
      expect(inherited).not.toContain('workflow:create');
    });

    it('admin inherits view permissions from parent', () => {
      const inherited = resolver.resolveInheritedPermissions('admin', 'child_org');
      expect(inherited).toContain('workflow:view');
      expect(inherited).toContain('org:view');
    });
  });

  describe('resolveEffectivePermissions', () => {
    it('combines direct and inherited permissions', () => {
      const perms = resolver.resolveEffectivePermissions('viewer', 'developer', ['parent', 'child']);
      // viewer has workflow:view directly; developer inherits workflow:view from parent
      expect(perms).toContain('workflow:view');
    });

    it('uses only direct permissions when no parent', () => {
      const perms = resolver.resolveEffectivePermissions('analyst', null, ['org_1']);
      expect(perms).toContain('analytics:view');
      expect(perms).not.toContain('workflow:execute');
    });
  });

  // TODO: test with 5-level deep org hierarchy
  // TODO: test circular parent reference handling
});
