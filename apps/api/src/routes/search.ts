import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { getContainer } from '../container.js';
import { QueryParser } from '@conduit/search';

export function createSearchRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  router.get('/', requirePermission('workflow:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { searchIndex } = getContainer();
      const parser = new QueryParser();

      const queryStr = String(req.query['q'] ?? '');
      const parsed = parser.parse(queryStr);
      const statuses = parsed.filters['status']
        ? parser.getStatusFilter(parsed)
        : undefined;

      const result = searchIndex.search({
        query: parsed.terms.join(' '),
        orgId: req.user!.organizationId,
        resourceTypes: parsed.filters['type']
          ? [parsed.filters['type'] as 'workflow' | 'execution' | 'schedule' | 'worker']
          : undefined,
        limit: req.query['limit'] ? parseInt(String(req.query['limit']), 10) : 20,
        offset: req.query['offset'] ? parseInt(String(req.query['offset']), 10) : 0,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
