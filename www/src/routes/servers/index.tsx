import { NavbarDock } from "@/components/layout/navbar-dock";
import { createFileRoute } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
  createStandardSchemaV1,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { lazy, Suspense, useMemo, useState } from "react";

import { DashboardStatCards } from "@/components/dashboard/stats/dashboard-stat-cards";
import { HeroChartPanel } from "@/components/dashboard/charts/hero-chart-panel";
import { ServerMetricsGrid } from "@/components/dashboard/grids/server-metrics-grid";
import { DashboardLoadingSkeleton } from "@/components/dashboard/dashboard-loading-skeleton";
import { DashboardSearchInput } from "@/components/dashboard/controls/search-input";
import { DashboardTimeControls } from "@/components/dashboard/controls/time-controls";
import { ServerFilterMenu } from "@/components/dashboard/server/server-filter-menu";
import { ServerStatusFilterToggle } from "@/components/dashboard/server/status-filter-toggle";
import { InfiniteScrollFooter } from "@/components/dashboard/infinite-scroll-footer";
import { QueryErrorState } from "@/components/query-error-state";
import { MetricChartsScope } from "@/components/metrics/metric-charts-scope";
import { Button } from "@/components/ui/button";
import { useMetricTimeWindowControls } from "@/hooks/metrics/use-metric-time-window-controls";
import { usePersistedServerSort } from "@/hooks/use-persisted-server-sort";
import { useDashboardRefresh } from "@/hooks/use-dashboard-refresh";
import { serverPlatformFilterParser } from "@/lib/api/platform";
import { resolveServerSort, serverSortParsers } from "@/lib/api/server-sort";
import { serversInfiniteQueryOptions } from "@/lib/api/servers.queries";
import { pinnedServersQueryOptions } from "@/lib/api/pinned-servers.queries";
import { useAuth } from "@/lib/auth/context";
import { pageTitle } from "@/lib/page-title";
import { metricTimeWindowParsers } from "@/lib/metrics/time-window";

const PinnedServersGrid = lazy(() =>
  import("@/components/dashboard/grids/pinned-servers-grid").then((mod) => ({
    default: mod.PinnedServersGrid,
  })),
);

// The suggestion form pulls in admin fields + mcutils lookup; load on demand.
const SuggestServerDialog = lazy(() =>
  import("@/components/dashboard/suggest-server-dialog").then((mod) => ({
    default: mod.SuggestServerDialog,
  })),
);

const serverStatusFilterParser = parseAsStringLiteral([
  "all",
  "online",
  "offline",
]).withDefault("all");

const serversSearchParsers = {
  ...metricTimeWindowParsers,
  ...serverSortParsers,
  platform: serverPlatformFilterParser,
  status: serverStatusFilterParser,
};

export const Route = createFileRoute("/servers/")({
  validateSearch: createStandardSchemaV1(serversSearchParsers, {
    partialOutput: true,
  }),
  loaderDeps: ({ search }) => ({
    sort: resolveServerSort(search),
    platform: search.platform ?? "all",
    status: search.status ?? "all",
  }),
  loader: async ({ context: { queryClient }, deps }) => {
    await queryClient.ensureInfiniteQueryData(
      serversInfiniteQueryOptions(deps),
    );
  },
  head: () => ({
    meta: [{ title: pageTitle("Servers") }],
  }),
  component: ServersPage,
});

function ServersPage() {
  const { refreshIntervalMs } = useDashboardRefresh();
  const { isAuthenticated } = useAuth();
  const navigate = Route.useNavigate();
  const [{ platform: platformFilter, status: statusFilter }, setFilters] =
    useQueryStates(
      {
        platform: serverPlatformFilterParser,
        status: serverStatusFilterParser,
      },
      { history: "replace", scroll: false },
    );
  const { serverSort, setServerSort } = usePersistedServerSort();
  const [suggestOpen, setSuggestOpen] = useState(false);

  const {
    data: serversData,
    isPending: serversPending,
    isFetching: serversFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    error: serversError,
    refetch: refetchServers,
  } = useInfiniteQuery({
    ...serversInfiniteQueryOptions({
      sort: serverSort,
      platform: platformFilter,
      status: statusFilter,
    }),
    refetchInterval: refreshIntervalMs === false ? false : refreshIntervalMs,
  });
  const { data: pinnedServersData } = useQuery({
    ...pinnedServersQueryOptions(),
    enabled: isAuthenticated,
    refetchInterval: refreshIntervalMs === false ? false : refreshIntervalMs,
  });

  const {
    timeWindow,
    setPresetTimeRange,
    setCustomTimeRange,
    handleZoomToRange,
  } = useMetricTimeWindowControls();

  const firstPage = serversData?.pages[0];
  const visibleServers = useMemo(
    () => serversData?.pages.flatMap((page) => page.servers) ?? [],
    [serversData?.pages],
  );
  const pinnedServers = pinnedServersData?.servers ?? [];
  const pinnedServerIds = useMemo(() => {
    const servers = pinnedServersData?.servers;
    if (!servers) {
      return new Set<string>();
    }
    return new Set(servers.map((server) => server.id));
  }, [pinnedServersData?.servers]);
  const globalSummary = firstPage?.summary;
  const showPageLoading = serversPending && !globalSummary;
  const hasActiveFilter = platformFilter !== "all" || statusFilter !== "all";

  function handleRetryServers() {
    void refetchServers();
  }

  function handleSuggestServer() {
    if (!isAuthenticated) {
      void navigate({ to: "/login" });
      return;
    }
    setSuggestOpen(true);
  }

  const headerControls = (
    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
      <ServerStatusFilterToggle
        value={statusFilter}
        allCount={firstPage?.totalAnyStatus ?? 0}
        onValueChange={(status) => void setFilters({ status })}
      />
      <ServerFilterMenu
        platform={platformFilter}
        sort={serverSort}
        onPlatformChange={(platform) => void setFilters({ platform })}
        onSortChange={setServerSort}
      />
      <DashboardSearchInput className="w-full sm:w-56" />
    </div>
  );

  const loadMoreFooter = (
    <InfiniteScrollFooter
      shown={visibleServers.length}
      total={firstPage?.total ?? 0}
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
            onRetry={handleRetryServers}
            isRetrying={serversFetching}
          />
        </main>
      ) : (
        <main className="dashboard-shell">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-[22px] leading-tight font-semibold tracking-tight">
                Servers
              </h1>
            </div>
            <NavbarDock className="flex-wrap">
              <DashboardTimeControls
                window={timeWindow}
                onPresetChange={setPresetTimeRange}
                onCustomChange={setCustomTimeRange}
              />
              <Button type="button" onClick={handleSuggestServer}>
                <Plus className="size-4" aria-hidden />
                Suggest server
              </Button>
            </NavbarDock>
          </div>

          <DashboardStatCards
            summary={globalSummary}
            onlineServers={firstPage.onlineServers}
          />

          <MetricChartsScope
            window={timeWindow}
            onZoomToRange={handleZoomToRange}
          >
            <HeroChartPanel
              hasServers={globalSummary.trackedServers > 0}
              window={timeWindow}
            />

            {pinnedServers.length > 0 ? (
              <Suspense fallback={null}>
                <PinnedServersGrid
                  servers={pinnedServers}
                  window={timeWindow}
                />
              </Suspense>
            ) : null}

            <ServerMetricsGrid
              servers={visibleServers}
              window={timeWindow}
              trackedServers={globalSummary.trackedServers}
              hasActiveFilter={hasActiveFilter}
              headerTrailing={headerControls}
              footer={loadMoreFooter}
              pinnedServerIds={pinnedServerIds}
              showPinButtons={isAuthenticated}
            />
          </MetricChartsScope>
        </main>
      )}

      {suggestOpen ? (
        <Suspense fallback={null}>
          <SuggestServerDialog
            open={suggestOpen}
            onOpenChange={setSuggestOpen}
          />
        </Suspense>
      ) : null}
    </>
  );
}
