import { useMemo } from "react";

import { MetricChartView } from "@/components/metrics/metric-chart-view";
import {
  EMPTY_METRIC_TIME_SERIES,
  timeseriesToMetric,
} from "@/lib/api/metric-timeseries";
import type { MetricTimeSeries } from "@/lib/api/metric-timeseries";
import type { TimeseriesResponse } from "@/lib/api/types";
import type { VisibleTimeseriesQueryOptions } from "@/lib/api/visible-timeseries-options";
import { totalPlayersChart } from "@/lib/metrics/charts/players";
import type { ChartDefinition } from "@/lib/metrics/charts/types";
import {
  DASHBOARD_CHART_EMPTY_MESSAGE,
  DASHBOARD_CHART_PROPS,
  DASHBOARD_PLAYER_HISTORY_ERROR_MESSAGE,
} from "@/lib/metrics/dashboard-chart-constants";
import { useVisibleTimeseriesQuery } from "@/hooks/timeseries/use-visible-timeseries-query";
import { useIntersectionVisible } from "@/hooks/use-intersection-visible";
import { LoadingState } from "@/components/loading-state";
import { ChartEmpty } from "@/components/metrics/chart-empty";

/** One stacked series: a stable chart key, the legend label and its lanes. */
export type StackedEntityLane = {
  key: string;
  label: string;
  timeseries: TimeseriesResponse;
};

function buildStackedChartDefinition(
  id: string,
  lanes: StackedEntityLane[],
): ChartDefinition {
  return {
    id,
    title: "Total players",
    series: lanes.map((lane) => ({
      key: lane.key,
      label: lane.label,
      unit: "count" as const,
      axis: "left",
      fill: true,
    })),
    axes: {
      left: { unit: "count" as const, yRange: "autoMin" as const },
    },
  };
}

function stackedToMetricTimeSeries(
  response: { from: number; to: number },
  lanes: StackedEntityLane[],
): MetricTimeSeries {
  if (lanes.length === 0) return EMPTY_METRIC_TIME_SERIES;

  const allTimestamps = new Set<number>();
  const entityLanes: Array<{
    key: string;
    timestamps: number[];
    values: Array<number | null>;
  }> = [];

  for (const lane of lanes) {
    const metric = timeseriesToMetric(lane.timeseries);
    const values = metric.series.players_online;
    const ts = metric.timestamps;
    for (const t of ts) allTimestamps.add(t);
    entityLanes.push({
      key: lane.key,
      timestamps: ts,
      values,
    });
  }

  const timestamps = [...allTimestamps].sort((a, b) => a - b);
  const series: Record<string, Array<number | null>> = {};

  for (const lane of entityLanes) {
    const valueMap = new Map(
      lane.timestamps.map((t, i) => [t, lane.values[i]]),
    );
    series[lane.key] = timestamps.map((t) => valueMap.get(t) ?? null);
  }

  return {
    from: response.from,
    to: response.to,
    step: null,
    timestamps,
    series,
  };
}

type StackedEntityPlayersChartProps<
  TData extends { from: number; to: number },
> = {
  timeseriesOptions: VisibleTimeseriesQueryOptions<TData>;
  height: number;
  chartId: string;
  selectLanes: (data: TData) => StackedEntityLane[];
};

export function StackedEntityPlayersChart<
  TData extends { from: number; to: number },
>({
  timeseriesOptions,
  height,
  chartId,
  selectLanes,
}: StackedEntityPlayersChartProps<TData>) {
  const { ref, isIntersecting, hasBeenVisible } = useIntersectionVisible();
  const { data, isPending, isError } = useVisibleTimeseriesQuery<TData>(
    timeseriesOptions,
    isIntersecting,
    true,
  );

  const lanes = useMemo(
    () => (data ? selectLanes(data) : null),
    [data, selectLanes],
  );

  const chartData = useMemo(() => {
    if (!data || !lanes) return null;
    return stackedToMetricTimeSeries(data, lanes);
  }, [data, lanes]);

  const chartDef = useMemo(() => {
    if (!lanes) return null;
    return buildStackedChartDefinition(chartId, lanes);
  }, [chartId, lanes]);

  if (!hasBeenVisible && !data) {
    return <div ref={ref} style={{ height }} aria-hidden />;
  }

  if (isError) {
    return (
      <div ref={ref} className="w-full">
        <ChartEmpty
          message={DASHBOARD_PLAYER_HISTORY_ERROR_MESSAGE}
          height={height}
          className="text-sm text-destructive"
        />
      </div>
    );
  }

  const showLoading = isIntersecting && isPending && !data;

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {chartDef && chartData ? (
        <MetricChartView
          def={chartDef}
          data={chartData}
          height={height}
          emptyMessage={DASHBOARD_CHART_EMPTY_MESSAGE}
          className="h-full"
          mode="stack"
          {...DASHBOARD_CHART_PROPS}
        />
      ) : (
        <MetricChartView
          def={totalPlayersChart}
          data={EMPTY_METRIC_TIME_SERIES}
          height={height}
          emptyMessage={DASHBOARD_CHART_EMPTY_MESSAGE}
          className="h-full"
          {...DASHBOARD_CHART_PROPS}
        />
      )}
      {showLoading ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-card/80">
          <LoadingState message="Loading player history…" />
        </div>
      ) : null}
    </div>
  );
}
