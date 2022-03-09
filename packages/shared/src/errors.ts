export class ConduitError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    code: string,
    statusCode = 500,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ConduitError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends ConduitError {
  constructor(resource: string, id: string) {
    super(`${resource} with id '${id}' not found`, 'NOT_FOUND', 404, {
      resource,
      id,
    });
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends ConduitError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', 400, details);
    this.name = 'ValidationError';
  }
}

export class UnauthorizedError extends ConduitError {
  constructor(message = 'Unauthorized') {
    super(message, 'UNAUTHORIZED', 401);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends ConduitError {
  constructor(message = 'Forbidden', details?: Record<string, unknown>) {
    super(message, 'FORBIDDEN', 403, details);
    this.name = 'ForbiddenError';
  }
}

export class ConflictError extends ConduitError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'CONFLICT', 409, details);
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends ConduitError {
  public readonly retryAfter: number;

  constructor(retryAfter: number) {
    super('Too many requests', 'RATE_LIMIT_EXCEEDED', 429);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
}

export class InternalError extends ConduitError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'INTERNAL_ERROR', 500, details);
    this.name = 'InternalError';
  }
}

export class ServiceUnavailableError extends ConduitError {
  constructor(service: string) {
    super(`Service '${service}' is unavailable`, 'SERVICE_UNAVAILABLE', 503, {
      service,
    });
    this.name = 'ServiceUnavailableError';
  }
}

export function isConduitError(err: unknown): err is ConduitError {
  return err instanceof ConduitError;
}

export function toConduitError(err: unknown): ConduitError {
  if (isConduitError(err)) return err;
  if (err instanceof Error) {
    return new InternalError(err.message);
  }
  return new InternalError('An unknown error occurred');
}
