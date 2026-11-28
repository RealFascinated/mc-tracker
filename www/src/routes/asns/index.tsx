import { NavbarDock } from "@/components/layout/navbar-dock";
import { DashboardTimeControls } from "@/components/dashboard/controls/time-controls";
import { createFileRoute } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createStandardSchemaV1, useQueryStates } from "nuqs";
import { useCallback, useMemo } from "react";

import { AsnMetricsGrid } from "@/components/dashboard/grids/asn-metrics-grid";
import { AsnSortMenu } from "@/components/dashboard/server/asn-sort-menu";
import { DashboardStatCards } from "@/components/dashboard/stats/dashboard-stat-cards";
import { HeroChartPanel } from "@/components/dashboard/charts/hero-chart-panel";
import {
  DashboardLoadingSkeleton,
  GridSkeleton,
} from "@/components/dashboard/dashboard-loading-skeleton";
import { InfiniteScrollFooter } from "@/components/dashboard/infinite-scroll-footer";
import { QueryErrorState } from "@/components/query-error-state";
import { MetricChartsScope } from "@/components/metrics/metric-charts-scope";
import { useMetricTimeWindowControls } from "@/hooks/metrics/use-metric-time-window-controls";
import { useDashboardRefresh } from "@/hooks/use-dashboard-refresh";
import { asnsInfiniteQueryOptions } from "@/lib/api/asns.queries";
import { serversSummaryQueryOptions } from "@/lib/api/servers.queries";
import {
  asnSortParsers,
  asnSortToSearchParams,
  resolveAsnSort,
} from "@/lib/api/asn-sort";
import type { AsnSort } from "@/lib/api/asn-sort";
import { pageTitle } from "@/lib/page-title";
import { metricTimeWindowParsers } from "@/lib/metrics/time-window";

const asnsSearchParsers = {
  ...metricTimeWindowParsers,
  ...asnSortParsers,
};

export const Route = createFileRoute("/asns/")({
  validateSearch: createStandardSchemaV1(asnsSearchParsers, {
    partialOutput: true,
  }),
  loaderDeps: ({ search }) => ({ sort: resolveAsnSort(search) }),
  loader: async ({ context: { queryClient }, deps }) => {
    await Promise.all([
      queryClient.ensureQueryData(serversSummaryQueryOptions()),
      queryClient.ensureInfiniteQueryData(asnsInfiniteQueryOptions(deps.sort)),
    ]);
  },
  head: () => ({
    meta: [{ title: pageTitle("ASNs") }],
  }),
  component: AsnsPage,
});

function AsnsPage() {
  const { refreshIntervalMs } = useDashboardRefresh();
  const [urlSort, setUrlSort] = useQueryStates(asnSortParsers, {
    history: "replace",
    scroll: false,
  });

  const asnSort = useMemo(() => resolveAsnSort(urlSort), [urlSort]);

  const {
    data: serversData,
    isPending: serversPending,
    isFetching: serversFetching,
    error: serversError,
    refetch: refetchServers,
  } = useQuery({
    ...serversSummaryQueryOptions(),
    refetchInterval: refreshIntervalMs === false ? false : refreshIntervalMs,
  });
  const {
    data: asnsData,
    isFetching: asnsFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    error: asnsError,
    refetch: refetchAsns,
  } = useInfiniteQuery({
    ...asnsInfiniteQueryOptions(asnSort),
    refetchInterval: refreshIntervalMs === false ? false : refreshIntervalMs,
  });

  const firstAsnPage = asnsData?.pages[0];
  const visibleAsns = useMemo(
    () => asnsData?.pages.flatMap((page) => page.asns) ?? [],
    [asnsData?.pages],
  );
  const setAsnSort = useCallback(
    (sort: AsnSort) => {
      void setUrlSort(asnSortToSearchParams(sort));
    },
    [setUrlSort],
  );

  const {
    timeWindow,
    handleZoomToRange,
    setPresetTimeRange,
    setCustomTimeRange,
  } = useMetricTimeWindowControls();

  const globalSummary = serversData?.summary;
  const showPageLoading = serversPending && !globalSummary;

  function handleRetrySummary() {
    void refetchServers();
  }

  function handleRetryAsns() {
    void refetchAsns();
  }

  const loadMoreFooter = (
    <InfiniteScrollFooter
      shown={visibleAsns.length}
      total={firstAsnPage?.total ?? 0}
      onLoadMore={() => {
        if (hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      }}
    />
  );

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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-[22px] leading-tight font-semibold tracking-tight">
                Networks
              </h1>
            </div>
            <NavbarDock className="flex-wrap">
              <DashboardTimeControls
                window={timeWindow}
                onPresetChange={setPresetTimeRange}
                onCustomChange={setCustomTimeRange}
              />
            </NavbarDock>
          </div>
          <DashboardStatCards
            summary={globalSummary}
            onlineServers={serversData.onlineServers}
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

            {!firstAsnPage ? (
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
                trackedAsns={firstAsnPage.summary.trackedAsns}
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
