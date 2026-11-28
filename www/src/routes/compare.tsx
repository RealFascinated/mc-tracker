import { NavbarDock } from "@/components/layout/navbar-dock";
import { DashboardTimeControls } from "@/components/dashboard/controls/time-controls";
import { PageHeader } from "@/components/layout/page-header";
import { createFileRoute } from "@tanstack/react-router";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { ComparePlayersChart } from "@/components/compare/players-chart";
import { CompareServersTable } from "@/components/compare/table";
import { MetricChartsScope } from "@/components/metrics/metric-charts-scope";
import { useMetricTimeWindowControls } from "@/hooks/metrics/use-metric-time-window-controls";
import { serversCompareQueryOptions } from "@/lib/api/compare.queries";
import { serverQueryOptions } from "@/lib/api/servers.queries";
import { comparePlatformWarning } from "@/lib/api/platform";
import {
  MIN_COMPARE_SERVERS,
  parseCompareIdsParam,
  serializeCompareIds,
} from "@/lib/compare/ids";
import { pageTitle } from "@/lib/page-title";
import type { MetricTimeWindowSearch } from "@/lib/metrics/time-window";
import { parseMetricTimeWindowSearch } from "@/lib/metrics/time-window";

type CompareSearch = MetricTimeWindowSearch & {
  ids?: string;
};

export const Route = createFileRoute("/compare")({
  validateSearch: (search: Record<string, unknown>): CompareSearch => ({
    ...parseMetricTimeWindowSearch(search),
    ids: typeof search.ids === "string" ? search.ids : undefined,
  }),
  head: () => ({
    meta: [{ title: pageTitle("Compare servers") }],
  }),
  component: ComparePage,
});

function ComparePage() {
  const {
    range: searchRange,
    from: searchFrom,
    to: searchTo,
    ids: idsParam,
  } = Route.useSearch();
  const navigate = Route.useNavigate();
  const serverIds = useMemo(() => parseCompareIdsParam(idsParam), [idsParam]);

  const {
    timeWindow,
    handleZoomToRange,
    setPresetTimeRange,
    setCustomTimeRange,
  } = useMetricTimeWindowControls(
    { range: searchRange, from: searchFrom, to: searchTo },
    navigate,
  );

  const setServerIds = (ids: string[]) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        ids: ids.length > 0 ? serializeCompareIds(ids) : undefined,
      }),
    });
  };

  const canCompare = serverIds.length >= MIN_COMPARE_SERVERS;

  const { data, isPending, isError } = useQuery({
    ...serversCompareQueryOptions(serverIds, timeWindow),
    enabled: canCompare,
  });

  const serverDetailQueries = useQueries({
    queries: serverIds.map((id) => serverQueryOptions(id)),
  });

  const platformWarning = useMemo(
    () =>
      comparePlatformWarning(
        serverDetailQueries
          .map((query) => query.data)
          .filter(
            (server): server is NonNullable<typeof server> => server != null,
          ),
      ),
    [serverDetailQueries],
  );

  return (
    <main className="dashboard-shell compare-page">
      <PageHeader
        title="Compare servers"
        actions={
          <NavbarDock>
            <DashboardTimeControls
              window={timeWindow}
              onPresetChange={setPresetTimeRange}
              onCustomChange={setCustomTimeRange}
            />
          </NavbarDock>
        }
      />

      <>
        <CompareServersTable
          ids={serverIds}
          onIdsChange={setServerIds}
          compareData={data}
          compareLoading={canCompare && isPending}
        />
      </>

      {canCompare && isError ? (
        <p className="text-destructive">Failed to load compare chart.</p>
      ) : null}

      {canCompare && data && data.servers.length > 0 ? (
        <MetricChartsScope
          window={timeWindow}
          onZoomToRange={handleZoomToRange}
        >
          {platformWarning ? (
            <p className="text-sm text-muted-foreground">{platformWarning}</p>
          ) : null}

          <>
            <ComparePlayersChart
              servers={data.servers}
              window={timeWindow}
              from={data.from}
              to={data.to}
            />
          </>
        </MetricChartsScope>
      ) : null}
    </main>
  );
}
