import { z } from 'zod';
import { type DataResponse, DataResponseSchema } from '../http';

export const HealthSchema = z.object({ status: z.literal('ok') });

export const ReadinessSchema = z.object({
  status: z.literal('ready'),
  database: z.literal('up'),
});

export const HealthResponseSchema = DataResponseSchema(HealthSchema);
export const ReadinessResponseSchema = DataResponseSchema(ReadinessSchema);

export type Health = z.infer<typeof HealthSchema>;
export type Readiness = z.infer<typeof ReadinessSchema>;
export type HealthResponse = DataResponse<Health>;
export type ReadinessResponse = DataResponse<Readiness>;
