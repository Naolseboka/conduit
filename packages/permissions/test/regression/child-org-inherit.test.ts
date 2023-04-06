import { describe, it, expect } from 'vitest';
import { PermissionEngine } from '../../src/PermissionEngine.js';

// Regression: Child org members were not inheriting workflow:execute permission
// from the parent org's admin role. The RoleResolver's inheritance chain was
// cut after one level when orgPath had more than two segments.
describe('PermissionEngine child org inheritance regression', () => {
  it('grants workflow:execute to child org member via parent admin role', () => {
    const engine = new PermissionEngine();
    const allowed = engine.check(
      { userId: 'u1', role: 'member', organizationId: 'child-org',
        orgPath: ['root-org', 'parent-org', 'child-org'], parentRole: 'admin' },
      'workflow:execute',
    );
    expect(allowed).toBe(true);
  });
});
