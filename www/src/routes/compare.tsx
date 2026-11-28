import { NavbarDock } from "@/components/layout/navbar-dock";
import { DashboardTimeControls } from "@/components/dashboard/controls/time-controls";
import { PageHeader } from "@/components/layout/page-header";
import { createFileRoute } from "@tanstack/react-router";
import { useQueries, useQuery } from "@tanstack/react-query";
import { createStandardSchemaV1, useQueryState } from "nuqs";
import { useMemo } from "react";

import { ComparePlayersChart } from "@/components/compare/players-chart";
import { CompareServersTable } from "@/components/compare/table";
import { MetricChartsScope } from "@/components/metrics/metric-charts-scope";
import { useMetricTimeWindowControls } from "@/hooks/metrics/use-metric-time-window-controls";
import { serversCompareQueryOptions } from "@/lib/api/compare.queries";
import { serverQueryOptions } from "@/lib/api/servers.queries";
import { comparePlatformWarning } from "@/lib/api/platform";
import { compareIdsParser, MIN_COMPARE_SERVERS } from "@/lib/compare/ids";
import { pageTitle } from "@/lib/page-title";
import { metricTimeWindowParsers } from "@/lib/metrics/time-window";

const compareSearchParsers = {
  ...metricTimeWindowParsers,
  ids: compareIdsParser,
};

export const Route = createFileRoute("/compare")({
  validateSearch: createStandardSchemaV1(compareSearchParsers, {
    partialOutput: true,
  }),
  head: () => ({
    meta: [{ title: pageTitle("Compare servers") }],
  }),
  component: ComparePage,
});

function ComparePage() {
  const [serverIds, setServerIds] = useQueryState(
    "ids",
    compareIdsParser.withOptions({ history: "push", scroll: true }),
  );

  const {
    timeWindow,
    handleZoomToRange,
    setPresetTimeRange,
    setCustomTimeRange,
  } = useMetricTimeWindowControls();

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
          onIdsChange={(ids) => void setServerIds(ids)}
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
