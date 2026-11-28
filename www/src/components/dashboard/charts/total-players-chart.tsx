import { useMemo } from "react";

import { PlayersMetricChart } from "@/components/dashboard/charts/players-metric-chart";
import { StackedEntityPlayersChart } from "@/components/dashboard/charts/stacked-entity-players-chart";
import type { StackedEntityLane } from "@/components/dashboard/charts/stacked-entity-players-chart";
import { MetricChartView } from "@/components/metrics/metric-chart-view";
import { EMPTY_METRIC_TIME_SERIES } from "@/lib/api/metric-timeseries";
import { asnChartSlug, asnDisplayName } from "@/lib/api/asns";
import type { PerAsnTimeseriesResponse } from "@/lib/api/asns";
import { perAsnTimeseriesQueryOptions } from "@/lib/api/asns.queries";
import {
  perServerTimeseriesQueryOptions,
  totalTimeseriesQueryOptions,
} from "@/lib/api/servers.queries";
import type {
  PerServerTimeseriesItem,
  PerServerTimeseriesResponse,
} from "@/lib/api/servers";
import { toVisibleTimeseriesOptions } from "@/lib/api/visible-timeseries-options";
import type { VisibleTimeseriesQueryOptions } from "@/lib/api/visible-timeseries-options";
import { totalPlayersChart } from "@/lib/metrics/charts/players";
import { DASHBOARD_CHART_PROPS } from "@/lib/metrics/dashboard-chart-constants";
import type { MetricTimeWindow } from "@/lib/metrics/time-window";

type TotalPlayersChartProps = {
  hasServers: boolean;
  window: MetricTimeWindow;
  height?: number;
  showAnnotations?: boolean;
  mode?: "overall" | "servers";
};

function serverLane(server: PerServerTimeseriesItem): StackedEntityLane {
  return {
    key: `server_${server.id}`,
    label: server.name,
    timeseries: server,
  };
}

function selectServerLanes(
  response: PerServerTimeseriesResponse,
): StackedEntityLane[] {
  return response.servers.map(serverLane);
}

function asnLane(
  asn: PerAsnTimeseriesResponse["asns"][number],
): StackedEntityLane {
  return {
    key: `asn_${asnChartSlug(asn.asn, asn.asnOrg)}`,
    label: asnDisplayName(asn),
    timeseries: asn,
  };
}

function selectAsnLanes(
  response: PerAsnTimeseriesResponse,
): StackedEntityLane[] {
  return response.asns.map(asnLane);
}

export function TotalPlayersChart({
  hasServers,
  window,
  height = 300,
  showAnnotations = false,
  mode = "overall",
}: TotalPlayersChartProps) {
  const timeseriesOptions = useMemo(
    () => toVisibleTimeseriesOptions(totalTimeseriesQueryOptions(window)),
    [window],
  );

  const perServerOptions = useMemo(
    () => toVisibleTimeseriesOptions(perServerTimeseriesQueryOptions(window)),
    [window],
  );

  if (!hasServers) {
    return (
      <MetricChartView
        def={totalPlayersChart}
        data={EMPTY_METRIC_TIME_SERIES}
        emptyMessage="No servers configured."
        height={height}
        {...DASHBOARD_CHART_PROPS}
      />
    );
  }

  if (mode === "servers") {
    return (
      <PerServerChart timeseriesOptions={perServerOptions} height={height} />
    );
  }

  return (
    <PlayersMetricChart
      def={totalPlayersChart}
      timeseriesOptions={timeseriesOptions}
      height={height}
      showAnnotations={showAnnotations}
    />
  );
}

type PerServerChartProps = {
  timeseriesOptions: VisibleTimeseriesQueryOptions<PerServerTimeseriesResponse>;
  height: number;
};

function PerServerChart({ timeseriesOptions, height }: PerServerChartProps) {
  return (
    <StackedEntityPlayersChart
      timeseriesOptions={timeseriesOptions}
      height={height}
      chartId="total-players-per-server"
      selectLanes={selectServerLanes}
    />
  );
}

type AsnPlayersStackedChartProps = {
  window: MetricTimeWindow;
  height?: number;
};

export function AsnPlayersStackedChart({
  window,
  height = 320,
}: AsnPlayersStackedChartProps) {
  const timeseriesOptions = useMemo(
    () => toVisibleTimeseriesOptions(perAsnTimeseriesQueryOptions(window)),
    [window],
  );

  return (
    <StackedEntityPlayersChart
      timeseriesOptions={timeseriesOptions}
      height={height}
      chartId="total-players-per-asn"
      selectLanes={selectAsnLanes}
    />
  );
}
