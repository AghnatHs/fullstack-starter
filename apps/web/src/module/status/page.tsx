import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import {
  Badge,
  Button,
  ErrorNotice,
  PageHeader,
  Panel,
  SummaryCell,
  SummaryGrid,
  TableSkeleton,
} from '../../components/ui';
import { healthQuery, readinessQuery } from './queries';

export function StatusPage() {
  const health = useQuery(healthQuery);
  const readiness = useQuery(readinessQuery);
  const queryClient = useQueryClient();
  const fetching = health.isFetching || readiness.isFetching;
  const failed = health.isError || readiness.isError;

  const healthBadge = health.isPending ? (
    <Badge tone="neutral">Checking</Badge>
  ) : health.isError ? (
    <Badge tone="danger">Unavailable</Badge>
  ) : (
    <Badge tone="success">Healthy</Badge>
  );

  const readinessBadge = readiness.isPending ? (
    <Badge tone="neutral">Checking</Badge>
  ) : readiness.isError ? (
    <Badge tone="danger">Unknown</Badge>
  ) : readiness.data?.status === 'ready' ? (
    <Badge tone="success">Ready</Badge>
  ) : (
    <Badge tone="warning">Not ready</Badge>
  );

  return (
    <div className="space-y-3.5">
      <PageHeader
        breadcrumb="System"
        title="Status"
        description="The liveness check does not use the database. The readiness check does."
        actions={
          <Button
            variant="secondary"
            loading={fetching}
            onClick={() => void queryClient.invalidateQueries({ queryKey: ['status'] })}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            {fetching ? 'Checking...' : 'Refresh'}
          </Button>
        }
      />

      <SummaryGrid>
        <SummaryCell label="API health" value={healthBadge} />
        <SummaryCell label="Database readiness" value={readinessBadge} />
      </SummaryGrid>

      {failed ? <ErrorNotice message="A status check failed. Refresh to try again." /> : null}

      <Panel title="Checks" description="Live results from the API health and readiness endpoints.">
        {health.isPending || readiness.isPending ? (
          <TableSkeleton columns={4} label="Checking API health and database readiness..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Check</th>
                  <th scope="col">State</th>
                  <th scope="col">Detail</th>
                  <th scope="col">Endpoint</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="font-semibold">API health</td>
                  <td>{healthBadge}</td>
                  <td>
                    {health.isError
                      ? 'The API did not return a valid health response.'
                      : 'The API process answers requests.'}
                  </td>
                  <td>
                    <a
                      href="/api/health"
                      className="font-mono text-body-sm text-brand-70 underline-offset-2 hover:underline"
                    >
                      /api/health
                    </a>
                  </td>
                </tr>
                <tr>
                  <td className="font-semibold">Database readiness</td>
                  <td>{readinessBadge}</td>
                  <td>
                    {readiness.isError
                      ? 'The API did not return a valid readiness response.'
                      : readiness.data?.status === 'ready'
                        ? 'The database accepts queries.'
                        : 'The database is unavailable.'}
                  </td>
                  <td>
                    <a
                      href="/api/ready"
                      className="font-mono text-body-sm text-brand-70 underline-offset-2 hover:underline"
                    >
                      /api/ready
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p role="status" className="border-t border-stroke-2 px-3 py-2 text-caption text-fg-3">
          {fetching
            ? 'The status check is in progress.'
            : failed
              ? 'The status is unknown. Refresh to try again.'
              : 'The status reflects the most recent check.'}
        </p>
      </Panel>
    </div>
  );
}
