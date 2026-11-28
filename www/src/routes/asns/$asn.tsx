import { NavbarDock } from "@/components/layout/navbar-dock";
import { DashboardTimeControls } from "@/components/dashboard/controls/time-controls";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { createStandardSchemaV1, useQueryStates } from "nuqs";
import { useMemo } from "react";

import { AsnIdentityHeader } from "@/components/dashboard/server/asn-identity-header";
import { AsnPlayersChart } from "@/components/dashboard/charts/asn-players-chart";
import { DashboardCard } from "@/components/dashboard/cards/card";
import { DashboardCardHeader } from "@/components/dashboard/cards/card-header";
import { ServerMetricsGrid } from "@/components/dashboard/grids/server-metrics-grid";
import { NotFoundPage } from "@/components/not-found-page";
import { MetricChartsScope } from "@/components/metrics/metric-charts-scope";
import { useMetricTimeWindowControls } from "@/hooks/metrics/use-metric-time-window-controls";
import { usePersistedServerSort } from "@/hooks/use-persisted-server-sort";
import { asnDisplayName, asnOrgParser } from "@/lib/api/asns";
import { ensureQueryOrNotFound } from "@/lib/api/ensure-query-or-not-found";
import { asnQueryOptions } from "@/lib/api/asns.queries";
import {
  filterServersByPlatform,
  serverPlatformFilterParser,
} from "@/lib/api/platform";
import { serverSortParsers, sortServersBy } from "@/lib/api/server-sort";
import { withDashboardEntityQuery } from "@/lib/dashboard/entity-query";
import { useDashboardRefresh } from "@/hooks/use-dashboard-refresh";
import { pageTitle } from "@/lib/page-title";
import { metricTimeWindowParsers } from "@/lib/metrics/time-window";

const asnDetailSearchParsers = {
  ...metricTimeWindowParsers,
  ...serverSortParsers,
  asnOrg: asnOrgParser,
  platform: serverPlatformFilterParser,
};

export const Route = createFileRoute("/asns/$asn")({
  validateSearch: createStandardSchemaV1(asnDetailSearchParsers, {
    partialOutput: true,
  }),
  loaderDeps: ({ search }) => ({ asnOrg: search.asnOrg ?? "" }),
  loader: async ({ context: { queryClient }, params, deps: { asnOrg } }) =>
    ensureQueryOrNotFound(() =>
      queryClient.ensureQueryData(asnQueryOptions(params.asn, asnOrg)),
    ),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: pageTitle(loaderData ? asnDisplayName(loaderData) : "Network"),
      },
    ],
  }),
  notFoundComponent: () => (
    <NotFoundPage
      title="Network not found"
      description="No tracked network matches this ASN."
    />
  ),
  component: AsnDetailPage,
});

function AsnDetailPage() {
  const { asn } = Route.useParams();
  const { refreshIntervalMs } = useDashboardRefresh();
  const initialAsn = Route.useLoaderData();
  const [{ asnOrg, platform: platformFilter }, setFilters] = useQueryStates(
    { asnOrg: asnOrgParser, platform: serverPlatformFilterParser },
    { history: "replace", scroll: false },
  );
  const { serverSort, setServerSort } = usePersistedServerSort();

  const { data: asnDetail = initialAsn } = useQuery(
    withDashboardEntityQuery(
      asnQueryOptions(asn, asnOrg),
      initialAsn,
      refreshIntervalMs,
    ),
  );

  const {
    timeWindow,
    handleZoomToRange,
    setPresetTimeRange,
    setCustomTimeRange,
  } = useMetricTimeWindowControls();

  const filteredServers = useMemo(() => {
    const filtered = filterServersByPlatform(asnDetail.servers, platformFilter);
    return sortServersBy(filtered, serverSort);
  }, [asnDetail.servers, platformFilter, serverSort]);

  return (
    <main className="dashboard-shell server-detail-page">
      <AsnIdentityHeader
        asn={asnDetail}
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
            <DashboardCardHeader title="Player history" />
            <AsnPlayersChart
              asn={asnDetail.asn}
              asnOrg={asnDetail.asnOrg}
              window={timeWindow}
              height={360}
            />
          </DashboardCard>
        </>

        <ServerMetricsGrid
          servers={filteredServers}
          window={timeWindow}
          platformFilter={platformFilter}
          onPlatformFilterChange={(platform) => void setFilters({ platform })}
          sort={serverSort}
          onSortChange={setServerSort}
          trackedServers={asnDetail.summary.trackedServers}
          section={{
            title: "Servers on this network",
            subtitleDefault: `${asnDetail.serverCount} tracked server${asnDetail.serverCount === 1 ? "" : "s"}`,
            subtitleFiltered: (shown, total) =>
              `Showing ${shown} of ${total} servers`,
            emptyTracked: "No servers are tracked on this network.",
            emptyFiltered: "No servers match the selected platform.",
            emptyFilteredHint: "Switch to All, Java, or Bedrock.",
          }}
        />
      </MetricChartsScope>
    </main>
  );
}
