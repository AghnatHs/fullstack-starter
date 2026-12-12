import type { ContentfulStatusCode } from 'hono/utils/http-status';

export type AppErrorOptions = {
  readonly cause?: unknown;
  readonly errors?: readonly string[];
  readonly headers?: Record<string, string>;
};

/**
 * Base class for expected failures that the HTTP error middleware turns into
 * the shared error envelope. Never throw a bare `Error` for a handled failure.
 */
export class AppError extends Error {
  readonly errors: readonly string[] | undefined;
  readonly headers: Record<string, string> | undefined;
  readonly status: ContentfulStatusCode;

  constructor(status: ContentfulStatusCode, message: string, options: AppErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'AppError';
    this.status = status;
    this.headers = options.headers;
    this.errors = options.errors;
  }
}

/** The request body, query, or params failed schema validation. */
export class ValidationError extends AppError {
  constructor(message: string, errors: readonly string[]) {
    super(400, message, { errors });
    this.name = 'ValidationError';
  }
}

/** The requested business resource does not exist. */
export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, message);
    this.name = 'NotFoundError';
  }
}

/** The operation conflicts with current persisted state. */
export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message);
    this.name = 'ConflictError';
  }
}

/** A business invariant rejected the operation. */
export class DomainError extends AppError {
  constructor(message: string) {
    super(422, message);
    this.name = 'DomainError';
  }
}
