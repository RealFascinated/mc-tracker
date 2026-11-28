import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";

import { DashboardStatCards } from "@/components/dashboard/stats/dashboard-stat-cards";
import { HeroChartPanel } from "@/components/dashboard/charts/hero-chart-panel";
import { ServerMetricsGrid } from "@/components/dashboard/grids/server-metrics-grid";
import { DashboardLoadingSkeleton } from "@/components/dashboard/dashboard-loading-skeleton";
import { DashboardSearchInput } from "@/components/dashboard/controls/search-input";
import { DashboardTimeControls } from "@/components/dashboard/controls/time-controls";
import { ServerFilterMenu } from "@/components/dashboard/server/server-filter-menu";
import { ServerStatusFilterToggle } from "@/components/dashboard/server/status-filter-toggle";
import { QueryErrorState } from "@/components/query-error-state";
import { MetricChartsScope } from "@/components/metrics/metric-charts-scope";
import { Button } from "@/components/ui/button";
import { useMetricTimeWindowControls } from "@/hooks/metrics/use-metric-time-window-controls";
import { usePersistedServerSort } from "@/hooks/use-persisted-server-sort";
import { useSearchParamNavigation } from "@/hooks/use-search-param-navigation";
import { useDashboardRefresh } from "@/hooks/use-dashboard-refresh";
import {
  filterServersByPlatform,
  parseServerPlatformFilterParam,
} from "@/lib/api/platform";
import type { ServerPlatformFilter } from "@/lib/api/platform";
import {
  parseServerSortFieldParam,
  parseSortOrderParam,
  resolveServerSort,
} from "@/lib/api/server-sort";
import type { ServerSortField, SortOrder } from "@/lib/api/server-sort";
import type { ServerStatus } from "@/lib/api/servers";
import { serversQueryOptions } from "@/lib/api/servers.queries";
import { pinnedServersQueryOptions } from "@/lib/api/pinned-servers.queries";
import { useAuth } from "@/lib/auth/context";
import { pageTitle } from "@/lib/page-title";
import type { MetricTimeRange } from "@/lib/metrics/range";
import { parseMetricTimeWindowSearch } from "@/lib/metrics/time-window";

const PAGE_SIZE = 24;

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

type StatusFilter = ServerStatus | "all";

function parseStatusParam(value: unknown): ServerStatus | undefined {
  if (value === "online" || value === "offline") {
    return value;
  }
  return undefined;
}

type ServersSearch = {
  range?: MetricTimeRange;
  from?: number;
  to?: number;
  platform?: ServerPlatformFilter;
  status?: ServerStatus;
  sort?: ServerSortField;
  order?: SortOrder;
};

export const Route = createFileRoute("/servers/")({
  validateSearch: (search: Record<string, unknown>): ServersSearch => ({
    ...parseMetricTimeWindowSearch(search),
    platform: parseServerPlatformFilterParam(search.platform),
    status: parseStatusParam(search.status),
    sort: parseServerSortFieldParam(search.sort),
    order: parseSortOrderParam(search.order),
  }),
  loaderDeps: ({ search }) => ({
    serverSort: resolveServerSort(search),
  }),
  loader: async ({ context: { queryClient }, deps: { serverSort } }) => {
    await queryClient.ensureQueryData(serversQueryOptions(serverSort));
  },
  head: () => ({
    meta: [{ title: pageTitle("Servers") }],
  }),
  component: ServersPage,
});

function ServersPage() {
  const { refreshIntervalMs } = useDashboardRefresh();
  const { isAuthenticated } = useAuth();
  const {
    range: searchRange,
    from: searchFrom,
    to: searchTo,
    platform: urlPlatform,
    status: urlStatus,
    sort: urlSortField,
    order: urlOrder,
  } = Route.useSearch();
  const navigate = Route.useNavigate();
  const platformFilter: ServerPlatformFilter = urlPlatform ?? "all";
  const statusFilter: StatusFilter = urlStatus ?? "all";
  const { serverSort, setServerSort } = usePersistedServerSort(navigate, {
    sort: urlSortField,
    order: urlOrder,
  });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [suggestOpen, setSuggestOpen] = useState(false);

  const {
    data: serversData,
    isPending: serversPending,
    isFetching: serversFetching,
    error: serversError,
    refetch: refetchServers,
  } = useQuery({
    ...serversQueryOptions(serverSort),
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
  } = useMetricTimeWindowControls(
    { range: searchRange, from: searchFrom, to: searchTo },
    navigate,
  );
  const setPlatformFilter = useSearchParamNavigation<ServerPlatformFilter>(
    navigate,
    "platform",
    "all",
  );
  const setStatusFilter = useSearchParamNavigation<StatusFilter>(
    navigate,
    "status",
    "all",
  );

  const allServers = serversData?.servers ?? [];
  const platformServers = useMemo(
    () => filterServersByPlatform(allServers, platformFilter),
    [allServers, platformFilter],
  );
  const filteredServers = useMemo(
    () =>
      statusFilter === "all"
        ? platformServers
        : platformServers.filter((server) => server.status === statusFilter),
    [platformServers, statusFilter],
  );
  const onlineServers = useMemo(
    () => allServers.filter((server) => server.status === "online").length,
    [allServers],
  );
  const visibleServers = filteredServers.slice(0, visibleCount);
  const pinnedServers = pinnedServersData?.servers ?? [];
  const pinnedServerIds = useMemo(() => {
    const servers = pinnedServersData?.servers;
    if (!servers) {
      return new Set<string>();
    }
    return new Set(servers.map((server) => server.id));
  }, [pinnedServersData?.servers]);
  const globalSummary = serversData?.summary;
  const showPageLoading = serversPending && !globalSummary;
  const hasActiveFilter = platformFilter !== "all" || statusFilter !== "all";

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [platformFilter, statusFilter, serverSort.field, serverSort.order]);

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
        allCount={platformServers.length}
        onValueChange={setStatusFilter}
      />
      <ServerFilterMenu
        platform={platformFilter}
        sort={serverSort}
        onPlatformChange={setPlatformFilter}
        onSortChange={setServerSort}
      />
      <DashboardSearchInput className="w-full sm:w-56" />
    </div>
  );

  const loadMoreFooter =
    filteredServers.length > 0 ? (
      <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1 text-[12.5px] text-muted-foreground">
        <span>
          Showing {visibleServers.length} of {filteredServers.length}
        </span>
        {visibleServers.length < filteredServers.length ? (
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
            onRetry={handleRetryServers}
            isRetrying={serversFetching}
          />
        </main>
      ) : (
        <main className="dashboard-shell">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-[22px] leading-tight font-semibold tracking-tight">
                Servers
              </h1>
              <p className="mt-1 text-muted-foreground">
                Live player counts across every tracked Minecraft server.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <DashboardTimeControls
                window={timeWindow}
                onPresetChange={setPresetTimeRange}
                onCustomChange={setCustomTimeRange}
              />
              <Button type="button" onClick={handleSuggestServer}>
                <Plus className="size-4" aria-hidden />
                Suggest server
              </Button>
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
