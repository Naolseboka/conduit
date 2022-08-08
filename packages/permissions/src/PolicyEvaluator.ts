import { Permission } from './RoleResolver.js';

export interface PolicyContext {
  userId: string;
  organizationId: string;
  permissions: Permission[];
  resourceOrgId?: string;
}

export interface Policy {
  id: string;
  name: string;
  effect: 'allow' | 'deny';
  permissions: Permission[];
  conditions?: PolicyCondition[];
}

export interface PolicyCondition {
  field: string;
  operator: 'eq' | 'neq' | 'in' | 'not_in';
  value: string | string[];
}

export type PolicyDecision = 'allow' | 'deny' | 'abstain';

/**
 * Evaluates access policies for a given context and required permission.
 * Deny policies take precedence over allow policies.
 */
export class PolicyEvaluator {
  evaluate(
    context: PolicyContext,
    requiredPermission: Permission,
    policies: Policy[] = [],
  ): PolicyDecision {
    // Check role-based permissions first
    if (!context.permissions.includes(requiredPermission)) {
      return 'deny';
    }

    // Apply explicit policies
    for (const policy of policies) {
      if (!policy.permissions.includes(requiredPermission)) continue;

      const conditionsMatch = this._evaluateConditions(policy.conditions ?? [], context);
      if (conditionsMatch) {
        if (policy.effect === 'deny') return 'deny';
      }
    }

    return 'allow';
  }

  canAccess(
    context: PolicyContext,
    requiredPermission: Permission,
    policies: Policy[] = [],
  ): boolean {
    return this.evaluate(context, requiredPermission, policies) === 'allow';
  }

  private _evaluateConditions(conditions: PolicyCondition[], context: PolicyContext): boolean {
    return conditions.every(condition => {
      const contextValue = this._getContextValue(condition.field, context);
      if (contextValue === undefined) return false;

      switch (condition.operator) {
        case 'eq': return contextValue === condition.value;
        case 'neq': return contextValue !== condition.value;
        case 'in':
          return Array.isArray(condition.value) && condition.value.includes(String(contextValue));
        case 'not_in':
          return Array.isArray(condition.value) && !condition.value.includes(String(contextValue));
        default:
          return false;
      }
    });
  }

  private _getContextValue(field: string, context: PolicyContext): string | undefined {
    switch (field) {
      case 'userId': return context.userId;
      case 'organizationId': return context.organizationId;
      case 'resourceOrgId': return context.resourceOrgId;
      default: return undefined;
    }
  }
}
