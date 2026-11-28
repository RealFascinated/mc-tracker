import { DashboardTimeControls } from "@/components/dashboard/controls/time-controls";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AsnMetricsGrid } from "@/components/dashboard/grids/asn-metrics-grid";
import { AsnSortMenu } from "@/components/dashboard/server/asn-sort-menu";
import { DashboardStatCards } from "@/components/dashboard/stats/dashboard-stat-cards";
import { HeroChartPanel } from "@/components/dashboard/charts/hero-chart-panel";
import {
  DashboardLoadingSkeleton,
  GridSkeleton,
} from "@/components/dashboard/dashboard-loading-skeleton";
import { QueryErrorState } from "@/components/query-error-state";
import { Button } from "@/components/ui/button";
import { MetricChartsScope } from "@/components/metrics/metric-charts-scope";
import { useMetricTimeWindowControls } from "@/hooks/metrics/use-metric-time-window-controls";
import { useDashboardRefresh } from "@/hooks/use-dashboard-refresh";
import { asnsQueryOptions } from "@/lib/api/asns.queries";
import { serversQueryOptions } from "@/lib/api/servers.queries";
import {
  asnSortToSearchParams,
  parseAsnSortFieldParam,
  resolveAsnSort,
  sortAsnsBy,
} from "@/lib/api/asn-sort";
import type { AsnSort, AsnSortField } from "@/lib/api/asn-sort";
import type { SortOrder } from "@/lib/api/server-sort";
import { parseSortOrderParam } from "@/lib/api/server-sort";
import { pageTitle } from "@/lib/page-title";
import type { MetricTimeRange } from "@/lib/metrics/range";
import { parseMetricTimeWindowSearch } from "@/lib/metrics/time-window";

const PAGE_SIZE = 24;

type AsnsSearch = {
  range?: MetricTimeRange;
  from?: number;
  to?: number;
  sort?: AsnSortField;
  order?: SortOrder;
};

export const Route = createFileRoute("/asns/")({
  validateSearch: (search: Record<string, unknown>): AsnsSearch => ({
    ...parseMetricTimeWindowSearch(search),
    sort: parseAsnSortFieldParam(search.sort),
    order: parseSortOrderParam(search.order),
  }),
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.ensureQueryData(serversQueryOptions()),
      queryClient.ensureQueryData(asnsQueryOptions()),
    ]);
  },
  head: () => ({
    meta: [{ title: pageTitle("ASNs") }],
  }),
  component: AsnsPage,
});

function AsnsPage() {
  const { refreshIntervalMs } = useDashboardRefresh();
  const {
    range: searchRange,
    from: searchFrom,
    to: searchTo,
    sort: urlSort,
    order: urlOrder,
  } = Route.useSearch();
  const navigate = Route.useNavigate();

  const {
    data: serversData,
    isPending: serversPending,
    isFetching: serversFetching,
    error: serversError,
    refetch: refetchServers,
  } = useQuery({
    ...serversQueryOptions(),
    refetchInterval: refreshIntervalMs === false ? false : refreshIntervalMs,
  });
  const {
    data: asnsData,
    isFetching: asnsFetching,
    error: asnsError,
    refetch: refetchAsns,
  } = useQuery({
    ...asnsQueryOptions(),
    refetchInterval: refreshIntervalMs === false ? false : refreshIntervalMs,
  });

  const asnSort = useMemo(
    () => resolveAsnSort({ sort: urlSort, order: urlOrder }),
    [urlOrder, urlSort],
  );
  const sortedAsns = useMemo(
    () => sortAsnsBy(asnsData?.asns ?? [], asnSort),
    [asnSort, asnsData?.asns],
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const visibleAsns = sortedAsns.slice(0, visibleCount);
  const setAsnSort = useCallback(
    (sort: AsnSort) => {
      const params = asnSortToSearchParams(sort);
      void navigate({
        search: (prev) => ({
          ...prev,
          sort: params.sort,
          order: params.order,
        }),
        replace: true,
        resetScroll: false,
      });
    },
    [navigate],
  );

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [asnSort.field, asnSort.order]);

  const {
    timeWindow,
    handleZoomToRange,
    setPresetTimeRange,
    setCustomTimeRange,
  } = useMetricTimeWindowControls(
    { range: searchRange, from: searchFrom, to: searchTo },
    navigate,
  );

  const globalSummary = serversData?.summary;
  const onlineServers = useMemo(
    () =>
      (serversData?.servers ?? []).filter(
        (server) => server.status === "online",
      ).length,
    [serversData?.servers],
  );
  const showPageLoading = serversPending && !globalSummary;

  function handleRetrySummary() {
    void refetchServers();
  }

  function handleRetryAsns() {
    void refetchAsns();
  }

  const loadMoreFooter =
    sortedAsns.length > 0 ? (
      <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1 text-[12.5px] text-muted-foreground">
        <span>
          Showing {visibleAsns.length} of {sortedAsns.length}
        </span>
        {visibleAsns.length < sortedAsns.length ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
          >
            Load more
          </Button>
        ) : null}
      </div>
    ) : null;

  return (
    <>
      {showPageLoading ? (
        <DashboardLoadingSkeleton />
      ) : !globalSummary ? (
        <main className="dashboard-shell">
          <QueryErrorState
            title="Couldn't load the dashboard"
            description="Live player counts and peak history are unavailable."
            error={serversError}
            onRetry={handleRetrySummary}
            isRetrying={serversFetching}
          />
        </main>
      ) : (
        <main className="dashboard-shell">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-[22px] leading-tight font-semibold tracking-tight">
                Networks
              </h1>
              <p className="mt-1 text-muted-foreground">
                Live player counts grouped by hosting network.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <DashboardTimeControls
                window={timeWindow}
                onPresetChange={setPresetTimeRange}
                onCustomChange={setCustomTimeRange}
              />
            </div>
          </div>
          <DashboardStatCards
            summary={globalSummary}
            onlineServers={onlineServers}
          />

          <MetricChartsScope
            window={timeWindow}
            onZoomToRange={handleZoomToRange}
          >
            <HeroChartPanel
              hasServers={globalSummary.trackedServers > 0}
              window={timeWindow}
              scope="asns"
            />

            {!asnsData ? (
              asnsError ? (
                <QueryErrorState
                  title="Couldn't load network groupings"
                  description="The totals above are still live."
                  error={asnsError}
                  onRetry={handleRetryAsns}
                  isRetrying={asnsFetching}
                />
              ) : (
                <GridSkeleton />
              )
            ) : (
              <AsnMetricsGrid
                asns={visibleAsns}
                window={timeWindow}
                trackedAsns={asnsData.summary.trackedAsns}
                headerTrailing={
                  <AsnSortMenu value={asnSort} onValueChange={setAsnSort} />
                }
                footer={loadMoreFooter}
              />
            )}
          </MetricChartsScope>
        </main>
      )}
    </>
  );
}
