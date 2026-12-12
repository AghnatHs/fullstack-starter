import type { ZodError, ZodType } from 'zod';
import { ValidationError } from './errors';

export function formatIssues(error: ZodError, root = 'environment'): string {
  return error.issues
    .map((issue) => `${issue.path.join('.') || root}: ${issue.message}`)
    .join('\n');
}

/**
 * Parses untrusted boundary input with a shared schema. Routes call this and
 * never hand raw request data to a use case.
 */
export function parseInput<T>(schema: ZodType<T>, value: unknown, root = 'request'): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new ValidationError(
      'Request validation failed.',
      parsed.error.issues.map((issue) => `${issue.path.join('.') || root}: ${issue.message}`),
    );
  }
  return parsed.data;
}
