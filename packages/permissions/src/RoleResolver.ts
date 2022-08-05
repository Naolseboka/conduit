export type Role = 'admin' | 'developer' | 'analyst' | 'viewer' | 'operator';

export type Permission =
  | 'workflow:view'
  | 'workflow:create'
  | 'workflow:update'
  | 'workflow:delete'
  | 'workflow:execute'
  | 'run:view'
  | 'run:cancel'
  | 'schedule:view'
  | 'schedule:manage'
  | 'worker:view'
  | 'worker:manage'
  | 'analytics:view'
  | 'analytics:export'
  | 'audit:view'
  | 'user:view'
  | 'user:manage'
  | 'org:view'
  | 'org:manage';

export type PermissionScope = 'view' | 'execute' | 'manage' | 'admin';

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: [
    'workflow:view', 'workflow:create', 'workflow:update', 'workflow:delete', 'workflow:execute',
    'run:view', 'run:cancel',
    'schedule:view', 'schedule:manage',
    'worker:view', 'worker:manage',
    'analytics:view', 'analytics:export',
    'audit:view',
    'user:view', 'user:manage',
    'org:view', 'org:manage',
  ],
  developer: [
    'workflow:view', 'workflow:create', 'workflow:update', 'workflow:execute',
    'run:view', 'run:cancel',
    'schedule:view', 'schedule:manage',
    'worker:view',
    'analytics:view',
    'user:view',
    'org:view',
  ],
  operator: [
    'workflow:view', 'workflow:execute',
    'run:view', 'run:cancel',
    'schedule:view',
    'worker:view', 'worker:manage',
    'analytics:view',
    'org:view',
  ],
  analyst: [
    'workflow:view',
    'run:view',
    'schedule:view',
    'worker:view',
    'analytics:view', 'analytics:export',
    'org:view',
  ],
  viewer: [
    'workflow:view',
    'run:view',
    'schedule:view',
    'org:view',
  ],
};

export interface OrgNode {
  id: string;
  parentId: string | null;
  role: Role;
}

/**
 * Resolves effective permissions for a user in a given organization context.
 * Supports namespace inheritance: permissions flow from parent org to child.
 *
 * See ADR-004 for the RBAC + namespace inheritance design.
 */
export class RoleResolver {
  resolvePermissions(role: Role): Permission[] {
    return [...(ROLE_PERMISSIONS[role] ?? [])];
  }

  hasPermission(role: Role, permission: Permission): boolean {
    return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
  }

  /**
   * Resolves inherited permissions from a parent organization.
   * The user's role in the parent org grants a subset of permissions to child org access.
   *
   * BUG (TASK-007): Only 'view' permissions are inherited from the parent role.
   * If the parent role has 'execute' permissions (e.g. developer has workflow:execute),
   * the child org user does NOT inherit execute permissions even though they should.
   *
   * Fix: copy all permission types from parent, not just the ones with ':view' suffix.
   */
  resolveInheritedPermissions(parentRole: Role, _childOrgId: string): Permission[] {
    const parentPerms = this.resolvePermissions(parentRole);

    // BUG: only copies 'view' permissions — execute, manage, etc. are dropped
    return parentPerms.filter(p => p.endsWith(':view'));
  }

  resolveEffectivePermissions(
    directRole: Role,
    parentRole: Role | null,
    orgPath: string[],
  ): Permission[] {
    const direct = new Set(this.resolvePermissions(directRole));

    if (parentRole && orgPath.length > 1) {
      const inherited = this.resolveInheritedPermissions(parentRole, orgPath[orgPath.length - 1]);
      for (const perm of inherited) {
        direct.add(perm);
      }
    }

    return [...direct];
  }

  getPermissionsForScope(scope: PermissionScope): Permission[] {
    switch (scope) {
      case 'view':
        return [
          'workflow:view', 'run:view', 'schedule:view',
          'worker:view', 'analytics:view', 'audit:view',
          'user:view', 'org:view',
        ];
      case 'execute':
        return ['workflow:execute', 'run:cancel', 'schedule:manage'];
      case 'manage':
        return [
          'workflow:create', 'workflow:update', 'workflow:delete',
          'worker:manage', 'user:manage', 'analytics:export',
        ];
      case 'admin':
        return [...this.resolvePermissions('admin')];
    }
  }
}
