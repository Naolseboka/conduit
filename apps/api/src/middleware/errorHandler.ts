import { Request, Response, NextFunction } from 'express';
import { DomainError } from '@conduit/domain';
import { ZodError } from 'zod';

export interface ApiError {
  error: string;
  code: string;
  details?: unknown;
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof DomainError) {
    const statusCode = domainErrorToHttpStatus(err.code);
    res.status(statusCode).json({
      error: err.message,
      code: err.code,
      details: err.context,
    } as ApiError);
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.errors,
    } as ApiError);
    return;
  }

  if (process.env.NODE_ENV !== 'production') {
    console.error('[API Error]', err);
  }

  res.status(500).json({
    error: 'Internal server error',
    code: 'INTERNAL_ERROR',
  } as ApiError);
}

function domainErrorToHttpStatus(code: string): number {
  const map: Record<string, number> = {
    WORKFLOW_NOT_FOUND: 404,
    EXECUTION_NOT_FOUND: 404,
    JOB_NOT_FOUND: 404,
    INVALID_STATUS_TRANSITION: 409,
    SCHEDULE_CONFLICT: 409,
    INVALID_CRON_EXPRESSION: 400,
    VERSION_MISMATCH: 409,
    STEP_NOT_FOUND: 404,
  };
  return map[code] ?? 500;
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.path}`,
    code: 'NOT_FOUND',
  });
}
