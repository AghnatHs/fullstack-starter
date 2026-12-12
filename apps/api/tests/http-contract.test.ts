import { describe, expect, test } from 'bun:test';
import {
  ErrorResponseSchema,
  DataResponseSchema,
  MessageResponseSchema,
} from '@starter/shared/http';
import { Hono } from 'hono';
import { z } from 'zod';
import { AppError, ConflictError, DomainError, NotFoundError } from '../src/lib/errors';
import { dataResponse, messageResponse } from '../src/lib/http-response';
import { parseInput } from '../src/lib/validation';
import { handleError, handleNotFound } from '../src/middleware/error';

const createNoteSchema = z.object({ name: z.string().min(1) });

function createTestApp() {
  const app = new Hono();

  app.get('/data', (c) => dataResponse(c, 200, 'Loaded.', { id: 'note-1' }));
  app.post('/message', (c) => messageResponse(c, 201, 'Created.'));
  app.get('/domain', () => {
    throw new DomainError('Note: Archived notes cannot be renamed.');
  });
  app.get('/missing', () => {
    throw new NotFoundError('Note not found.');
  });
  app.get('/conflict', () => {
    throw new ConflictError('Note code already exists.');
  });
  app.get('/custom', () => {
    throw new AppError(418, 'Teapot.', {
      errors: ['first', 'second'],
      headers: { 'X-Test': 'yes' },
    });
  });
  app.post('/validation', async (c) => {
    const input = parseInput(createNoteSchema, await c.req.json());
    return dataResponse(c, 200, 'Valid.', input);
  });

  app.notFound(handleNotFound);
  app.onError(handleError);
  return app;
}

describe('HTTP contracts', () => {
  test('data responses carry status, message, and payload', async () => {
    const app = createTestApp();
    const response = await app.request('/data');
    expect(response.status).toBe(200);
    expect(DataResponseSchema(z.object({ id: z.string() })).parse(await response.json())).toEqual({
      success: true,
      statusCode: 200,
      message: 'Loaded.',
      data: { id: 'note-1' },
    });
  });

  test('message responses carry status and message without a payload', async () => {
    const app = createTestApp();
    const response = await app.request('/message', { method: 'POST' });
    expect(response.status).toBe(201);
    expect(MessageResponseSchema.parse(await response.json())).toEqual({
      success: true,
      statusCode: 201,
      message: 'Created.',
    });
  });

  test('business failures map to their status and error envelope', async () => {
    const app = createTestApp();

    const domain = await app.request('/domain');
    expect(domain.status).toBe(422);
    expect(ErrorResponseSchema.parse(await domain.json())).toEqual({
      success: false,
      statusCode: 422,
      message: 'Note: Archived notes cannot be renamed.',
    });

    const missing = await app.request('/missing');
    expect(missing.status).toBe(404);
    expect(ErrorResponseSchema.parse(await missing.json()).message).toBe('Note not found.');

    const conflict = await app.request('/conflict');
    expect(conflict.status).toBe(409);
    expect(ErrorResponseSchema.parse(await conflict.json()).message).toBe(
      'Note code already exists.',
    );
  });

  test('custom errors keep headers and validation details', async () => {
    const app = createTestApp();
    const response = await app.request('/custom');
    expect(response.status).toBe(418);
    expect(response.headers.get('x-test')).toBe('yes');
    expect(ErrorResponseSchema.parse(await response.json())).toEqual({
      success: false,
      statusCode: 418,
      message: 'Teapot.',
      errors: ['first', 'second'],
    });
  });

  test('boundary validation rejects bad input and passes parsed input', async () => {
    const app = createTestApp();

    const invalid = await app.request('/validation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '' }),
    });
    expect(invalid.status).toBe(400);
    const error = ErrorResponseSchema.parse(await invalid.json());
    expect(error.message).toBe('Request validation failed.');
    expect(error.errors).toHaveLength(1);
    expect(error.errors?.[0]?.startsWith('name: ')).toBe(true);

    const valid = await app.request('/validation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Groceries' }),
    });
    expect(valid.status).toBe(200);
    expect(DataResponseSchema(createNoteSchema).parse(await valid.json()).data).toEqual({
      name: 'Groceries',
    });
  });

  test('unknown routes use the error envelope', async () => {
    const response = await createTestApp().request('/unknown');
    expect(response.status).toBe(404);
    expect(ErrorResponseSchema.parse(await response.json())).toEqual({
      success: false,
      statusCode: 404,
      message: 'Not found',
    });
  });
});
