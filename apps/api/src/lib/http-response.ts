import type { DataResponse, MessageResponse } from '@starter/shared/http';
import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export function messageResponse(c: Context, status: ContentfulStatusCode, message: string) {
  const body: MessageResponse = { success: true, statusCode: status, message };
  return c.json(body, status);
}

export function dataResponse<T>(
  c: Context,
  status: ContentfulStatusCode,
  message: string,
  data: T,
) {
  const body: DataResponse<T> = { success: true, statusCode: status, message, data };
  return c.json(body, status);
}
