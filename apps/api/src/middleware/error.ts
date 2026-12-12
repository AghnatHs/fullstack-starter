import type { ErrorResponse } from '@starter/shared/http';
import type { ErrorHandler, NotFoundHandler } from 'hono';
import { AppError } from '../lib/errors';

export const handleError: ErrorHandler = (error, c) => {
  if (error instanceof AppError) {
    for (const [name, value] of Object.entries(error.headers ?? {})) c.header(name, value);
    const body: ErrorResponse = {
      success: false,
      statusCode: error.status,
      message: error.message,
      ...(error.errors?.length ? { errors: [...error.errors] } : {}),
    };
    return c.json(body, error.status);
  }

  console.error(error);
  const body: ErrorResponse = {
    success: false,
    statusCode: 500,
    message: 'Internal server error',
  };
  return c.json(body, 500);
};

export const handleNotFound: NotFoundHandler = (c) => {
  const body: ErrorResponse = {
    success: false,
    statusCode: 404,
    message: 'Not found',
  };
  return c.json(body, 404);
};
