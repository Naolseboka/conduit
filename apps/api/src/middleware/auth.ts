import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';
import { hashApiKey, constantTimeEqual } from '@conduit/shared';

export interface AuthContext {
  organizationId: string;
  apiKeyId: string;
}

export interface AuthenticatedUser {
  userId: string;
  organizationId: string;
  role: string;
  orgPath?: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      user?: AuthenticatedUser;
    }
  }
}

export async function requireApiKey(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const keyFromHeader = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  const keyFromQuery = typeof req.query['api_key'] === 'string'
    ? req.query['api_key']
    : null;

  const rawKey = keyFromHeader ?? keyFromQuery;

  if (!rawKey) {
    res.status(401).json({ error: 'Missing API key', code: 'UNAUTHORIZED' });
    return;
  }

  const hashedKey = hashApiKey(rawKey);

  const apiKey = await prisma.apiKey.findUnique({
    where: { hashedKey },
    select: {
      id: true,
      orgId: true,
      isRevoked: true,
      expiresAt: true,
    },
  });

  if (!apiKey || apiKey.isRevoked) {
    res.status(401).json({ error: 'Invalid or revoked API key', code: 'UNAUTHORIZED' });
    return;
  }

  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
    res.status(401).json({ error: 'API key has expired', code: 'UNAUTHORIZED' });
    return;
  }

  // Update lastUsedAt asynchronously without blocking the request
  prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  }).catch(() => { /* fire and forget */ });

  req.auth = {
    organizationId: apiKey.orgId,
    apiKeyId: apiKey.id,
  };

  next();
}

export function requireAuth() {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    await requireApiKey(req, res, () => {
      if (req.auth) {
        req.user = {
          userId: req.auth.apiKeyId,
          organizationId: req.auth.organizationId,
          role: 'admin',
        };
      }
      next();
    });
  };
}

export function requireOrg(orgId: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.auth?.organizationId !== orgId) {
      res.status(403).json({ error: 'Forbidden', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
}
