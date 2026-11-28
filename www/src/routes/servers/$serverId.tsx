import { NavbarDock } from "@/components/layout/navbar-dock";
import { DashboardTimeControls } from "@/components/dashboard/controls/time-controls";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { ServerPlayersChart } from "@/components/dashboard/charts/server-players-chart";
import { ServerIdentityHeader } from "@/components/dashboard/server/identity-header";
import { DashboardCard } from "@/components/dashboard/cards/card";
import { DashboardCardHeader } from "@/components/dashboard/cards/card-header";
import { OverlayToggleGroup } from "@/components/dashboard/controls/overlay-toggle-group";
import { NotFoundPage } from "@/components/not-found-page";
import { MetricChartsScope } from "@/components/metrics/metric-charts-scope";
import { useMetricTimeWindowControls } from "@/hooks/metrics/use-metric-time-window-controls";
import { ensureQueryOrNotFound } from "@/lib/api/ensure-query-or-not-found";
import { serverQueryOptions } from "@/lib/api/servers.queries";
import { withDashboardEntityQuery } from "@/lib/dashboard/entity-query";
import { useDashboardRefresh } from "@/hooks/use-dashboard-refresh";
import { pageTitle } from "@/lib/page-title";
import type { MetricTimeRange } from "@/lib/metrics/range";
import { parseMetricTimeWindowSearch } from "@/lib/metrics/time-window";

type ServerDetailSearch = {
  range?: MetricTimeRange;
  from?: number;
  to?: number;
};

export const Route = createFileRoute("/servers/$serverId")({
  validateSearch: (search: Record<string, unknown>): ServerDetailSearch =>
    parseMetricTimeWindowSearch(search),
  loader: async ({ context: { queryClient }, params }) =>
    ensureQueryOrNotFound(() =>
      queryClient.ensureQueryData(serverQueryOptions(params.serverId)),
    ),
  head: ({ loaderData }) => ({
    meta: [{ title: pageTitle(loaderData?.name ?? "Server") }],
  }),
  notFoundComponent: () => (
    <NotFoundPage
      title="Server not found"
      description="No tracked server matches this address."
    />
  ),
  component: ServerDetailPage,
});

function ServerDetailPage() {
  const { serverId } = Route.useParams();
  const {
    range: searchRange,
    from: searchFrom,
    to: searchTo,
  } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { refreshIntervalMs } = useDashboardRefresh();
  const initialServer = Route.useLoaderData();

  const [showDailyAvg, setShowDailyAvg] = useState(false);
  const [showWeeklyAvg, setShowWeeklyAvg] = useState(false);

  const { data: server = initialServer } = useQuery(
    withDashboardEntityQuery(
      serverQueryOptions(serverId),
      initialServer,
      refreshIntervalMs,
    ),
  );

  const {
    timeWindow,
    handleZoomToRange,
    setPresetTimeRange,
    setCustomTimeRange,
  } = useMetricTimeWindowControls(
    { range: searchRange, from: searchFrom, to: searchTo },
    navigate,
  );

  return (
    <main className="dashboard-shell server-detail-page">
      <ServerIdentityHeader
        server={server}
        layout="page"
        trailing={
          <NavbarDock>
            <DashboardTimeControls
              window={timeWindow}
              onPresetChange={setPresetTimeRange}
              onCustomChange={setCustomTimeRange}
            />
          </NavbarDock>
        }
      />

      <MetricChartsScope window={timeWindow} onZoomToRange={handleZoomToRange}>
        <>
          <DashboardCard className="hero-chart-panel">
            <DashboardCardHeader
              title="Player history"
              subtitle="Players online over the selected period."
              trailingAction={
                <OverlayToggleGroup
                  aria-label="Chart overlays"
                  options={[
                    {
                      value: "daily",
                      label: "Daily avg",
                      color: "var(--chart-2)",
                    },
                    {
                      value: "weekly",
                      label: "Weekly avg",
                      color: "var(--chart-3)",
                    },
                  ]}
                  value={[
                    ...(showDailyAvg ? ["daily"] : []),
                    ...(showWeeklyAvg ? ["weekly"] : []),
                  ]}
                  onValueChange={(next) => {
                    setShowDailyAvg(next.includes("daily"));
                    setShowWeeklyAvg(next.includes("weekly"));
                  }}
                />
              }
            />
            <ServerPlayersChart
              serverId={server.id}
              window={timeWindow}
              height={360}
              avgOverlays={{
                dailyAvg: showDailyAvg,
                weeklyAvg: showWeeklyAvg,
              }}
            />
          </DashboardCard>
        </>
      </MetricChartsScope>
    </main>
  );
}
