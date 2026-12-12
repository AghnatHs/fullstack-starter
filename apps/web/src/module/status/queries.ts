import { queryOptions } from '@tanstack/react-query';
import { ErrorResponseSchema } from '@starter/shared/http';
import { HealthResponseSchema, ReadinessResponseSchema } from '@starter/shared/health';

type JsonResponse = { readonly data: unknown; readonly status: number };

async function fetchJson(url: string, signal: AbortSignal): Promise<JsonResponse> {
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    headers: { Accept: 'application/json' },
  });
  return { status: response.status, data: await response.json() };
}

export const healthQuery = queryOptions({
  queryKey: ['status', 'health'],
  queryFn: async ({ signal }) => {
    const response = await fetchJson('/api/health', signal);
    if (response.status !== 200) throw new Error('The API returned an unexpected response.');
    return HealthResponseSchema.parse(response.data).data;
  },
});

export const readinessQuery = queryOptions({
  queryKey: ['status', 'readiness'],
  queryFn: async ({ signal }) => {
    const response = await fetchJson('/api/ready', signal);
    if (response.status === 503) {
      ErrorResponseSchema.parse(response.data);
      return { status: 'not_ready' as const, database: 'down' as const };
    }
    if (response.status !== 200) throw new Error('The API returned an unexpected response.');
    return ReadinessResponseSchema.parse(response.data).data;
  },
});
