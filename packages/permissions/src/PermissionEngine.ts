import { RoleResolver, Role, Permission } from './RoleResolver.js';
import { PolicyEvaluator, PolicyContext, Policy } from './PolicyEvaluator.js';
import { ForbiddenError } from '@conduit/shared';

export interface UserContext {
  userId: string;
  role: Role;
  organizationId: string;
  orgPath?: string[];
  parentRole?: Role;
}

/**
 * High-level permission engine combining role-based and policy-based access control.
 * Used by API middleware to enforce access before handler execution.
 */
export class PermissionEngine {
  private readonly _resolver: RoleResolver;
  private readonly _evaluator: PolicyEvaluator;

  constructor() {
    this._resolver = new RoleResolver();
    this._evaluator = new PolicyEvaluator();
  }

  check(user: UserContext, permission: Permission, policies: Policy[] = []): boolean {
    const permissions = this._resolver.resolveEffectivePermissions(
      user.role,
      user.parentRole ?? null,
      user.orgPath ?? [user.organizationId],
    );

    const context: PolicyContext = {
      userId: user.userId,
      organizationId: user.organizationId,
      permissions,
    };

    return this._evaluator.canAccess(context, permission, policies);
  }

  assertPermission(user: UserContext, permission: Permission, policies: Policy[] = []): void {
    if (!this.check(user, permission, policies)) {
      throw new ForbiddenError(
        `User ${user.userId} lacks permission: ${permission}`,
        { userId: user.userId, permission, role: user.role },
      );
    }
  }

  getEffectivePermissions(user: UserContext): Permission[] {
    return this._resolver.resolveEffectivePermissions(
      user.role,
      user.parentRole ?? null,
      user.orgPath ?? [user.organizationId],
    );
  }
}
