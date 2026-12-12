import { z } from 'zod';

/**
 * The uniform success envelope for operations that return no payload.
 * Mirrors the ERP's `MessageResponse`.
 */
export const MessageResponseSchema = z.object({
  success: z.literal(true),
  statusCode: z.number().int(),
  message: z.string(),
});

/**
 * The uniform success envelope for operations that return a payload.
 * Mirrors the ERP's `DataResponse<T>`.
 */
export const DataResponseSchema = <T extends z.ZodType>(data: T) =>
  MessageResponseSchema.extend({ data });

/**
 * The uniform failure envelope produced by the API error middleware.
 */
export const ErrorResponseSchema = z.object({
  success: z.literal(false),
  statusCode: z.number().int(),
  message: z.string(),
  errors: z.array(z.string()).optional(),
});

export type MessageResponse = z.infer<typeof MessageResponseSchema>;
export type DataResponse<T> = MessageResponse & { data: T };
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
