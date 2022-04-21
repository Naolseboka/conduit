import { Request, Response, NextFunction } from 'express';
import { Permission } from '@conduit/permissions';
import { ForbiddenError, UnauthorizedError } from '@conduit/shared';
import { getContainer } from '../container.js';

export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }

    const { permissionEngine, auditLogger } = getContainer();

    const userCtx = {
      userId: req.user.userId,
      role: req.user.role as any,
      organizationId: req.user.organizationId,
      orgPath: req.user.orgPath,
    };

    const allowed = permissionEngine.check(userCtx, permission);

    if (!allowed) {
      auditLogger.logPermissionDenied(
        req.user.userId,
        permission,
        req.params['id'] ?? 'unknown',
        req.user.organizationId,
      ).catch(() => undefined);

      next(new ForbiddenError(`Permission denied: ${permission}`));
      return;
    }

    next();
  };
}
