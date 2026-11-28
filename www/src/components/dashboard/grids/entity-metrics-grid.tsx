import type { VisibleTimeseriesQueryOptions } from "@/lib/api/visible-timeseries-options";
import { Fragment, useMemo } from "react";
import type { ReactNode } from "react";
import { cn } from "cnfast";

import type { EntityPeakStats, TimeseriesResponse } from "@/lib/api/types";

import { LazyMetricChartBody } from "@/components/dashboard/charts/lazy-metric-chart-body";
import { Card } from "@/components/ui/card";
import { resolveLazyMetricChartState } from "@/components/dashboard/charts/lazy-metric-chart-state";
import { AnimatedStatValue } from "@/components/dashboard/stats/animated-stat-value";
import {
  useGridItemVisible,
  useIntersectionVisible,
} from "@/hooks/use-intersection-visible";
import { useVisibleTimeseriesQuery } from "@/hooks/timeseries/use-visible-timeseries-query";
import {
  EMPTY_METRIC_TIME_SERIES,
  timeseriesToMetric,
} from "@/lib/api/metric-timeseries";
import type { ChartDefinition } from "@/lib/metrics/charts/types";
import type { MetricTimeWindow } from "@/lib/metrics/time-window";
import { peakTimestampTooltip } from "@/lib/formatter";

export type EntityMetricsSectionCopy = {
  title: string;
  subtitleDefault: string;
  subtitleFiltered: (shown: number, total: number) => string;
  emptyTracked: string;
  emptyFiltered: string;
  emptyFilteredHint: string;
};

export type EntityMetricsBatchTimeseries<T, TTimeseries, TBatch> = {
  /** One query covering all items (e.g. every server at once) instead of per-item queries. */
  options: (window: MetricTimeWindow) => VisibleTimeseriesQueryOptions<TBatch>;
  /** Pull this item's timeseries out of the batch response. */
  extract: (item: T, batch: TBatch) => TTimeseries | undefined;
};

export type EntityMetricsGridConfig<
  T,
  TTimeseries extends TimeseriesResponse = TimeseriesResponse,
  TBatch = never,
> = {
  items: T[];
  window: MetricTimeWindow;
  hasActiveFilter?: boolean;
  trackedCount: number;
  headerTrailing?: ReactNode;
  getKey: (item: T) => string;
  renderHeader: (item: T) => ReactNode;
  chartDef: (item: T) => ChartDefinition;
  timeseriesOptions?: (
    item: T,
    window: MetricTimeWindow,
  ) => VisibleTimeseriesQueryOptions<TTimeseries>;
  /** When set, cards share one batched query instead of one per item. */
  batchTimeseries?: EntityMetricsBatchTimeseries<T, TTimeseries, TBatch>;
  timeseriesEnabled?: (item: T) => boolean;
  /** Rendered below the chart, inside the card. */
  renderFooter?: (item: T) => ReactNode;
  chartHeight?: number;
  chartVariant?: "card" | "sparkline";
  section: EntityMetricsSectionCopy;
  wrapItem?: (props: {
    item: T;
    visibilityKey: string;
    children: ReactNode;
  }) => ReactNode;
  gridContainerClassName?: string;
};

type EntityMetricsChartProps<
  T,
  TTimeseries extends TimeseriesResponse,
  TBatch,
> = {
  visibilityKey: string;
  item: T;
  window: MetricTimeWindow;
  chartDef: (item: T) => ChartDefinition;
  timeseriesOptions?: (
    item: T,
    window: MetricTimeWindow,
  ) => VisibleTimeseriesQueryOptions<TTimeseries>;
  batchTimeseries?: EntityMetricsBatchTimeseries<T, TTimeseries, TBatch>;
  timeseriesEnabled?: (item: T) => boolean;
  chartHeight: number;
  chartVariant: "card" | "sparkline";
};

function EntityMetricsChart<T, TTimeseries extends TimeseriesResponse, TBatch>({
  visibilityKey,
  item,
  window,
  chartDef,
  timeseriesOptions,
  batchTimeseries,
  timeseriesEnabled,
  chartHeight,
  chartVariant,
}: EntityMetricsChartProps<T, TTimeseries, TBatch>) {
  const { ref, isIntersecting, hasBeenVisible } =
    useGridItemVisible(visibilityKey);
  const def = useMemo(() => chartDef(item), [chartDef, item]);
  const enabled = timeseriesEnabled?.(item) ?? true;
  const perItemOptions = useMemo(
    () => (timeseriesOptions ? timeseriesOptions(item, window) : undefined),
    [timeseriesOptions, item, window],
  );
  const batchOptions = useMemo(
    () => (batchTimeseries ? batchTimeseries.options(window) : undefined),
    [batchTimeseries, window],
  );
  // Cards always provide one of the two sources (per-item or batch).
  const sourceOptions = (batchOptions ?? perItemOptions)!;
  const {
    data: sourceData,
    isPending,
    isError,
  } = useVisibleTimeseriesQuery<TTimeseries | TBatch>(
    sourceOptions,
    isIntersecting,
    enabled,
  );
  // `sourceData` is TBatch when batching, TTimeseries otherwise — the union
  // can't be narrowed by `batchTimeseries`, so cast at the extraction point.
  const data = useMemo((): TTimeseries | undefined => {
    if (sourceData == null) {
      return undefined;
    }
    return batchTimeseries
      ? batchTimeseries.extract(item, sourceData as TBatch)
      : (sourceData as TTimeseries);
  }, [batchTimeseries, item, sourceData]);

  const chartData = useMemo(
    () => (data ? timeseriesToMetric(data) : EMPTY_METRIC_TIME_SERIES),
    [data],
  );
  const chartState = useMemo(
    () =>
      resolveLazyMetricChartState({
        isVisible: isIntersecting,
        hasBeenVisible,
        isPending,
        isError,
        hasData: chartData.timestamps.length > 0,
      }),
    [isIntersecting, hasBeenVisible, isPending, isError, chartData],
  );

  return (
    <div
      ref={ref}
      className="entity-metrics-card-chart"
      style={{ height: chartHeight }}
    >
      <LazyMetricChartBody
        state={chartState}
        chartDef={def}
        chartData={chartData}
        height={chartHeight}
        variant={chartVariant}
        hydrateWhen={isIntersecting}
      />
    </div>
  );
}

type EntityMetricsCardProps<
  T,
  TTimeseries extends TimeseriesResponse,
  TBatch,
> = {
  visibilityKey: string;
  item: T;
  window: MetricTimeWindow;
  renderHeader: (item: T) => ReactNode;
  chartDef: (item: T) => ChartDefinition;
  timeseriesOptions?: (
    item: T,
    window: MetricTimeWindow,
  ) => VisibleTimeseriesQueryOptions<TTimeseries>;
  batchTimeseries?: EntityMetricsBatchTimeseries<T, TTimeseries, TBatch>;
  timeseriesEnabled?: (item: T) => boolean;
  renderFooter?: (item: T) => ReactNode;
  chartHeight: number;
  chartVariant: "card" | "sparkline";
};

type EntityMetricsCardHeaderProps<T> = {
  item: T;
  renderHeader: (item: T) => ReactNode;
};

function EntityMetricsCardHeader<T>({
  item,
  renderHeader,
}: EntityMetricsCardHeaderProps<T>) {
  return renderHeader(item);
}

function EntityMetricsCard<T, TTimeseries extends TimeseriesResponse, TBatch>({
  visibilityKey,
  item,
  window,
  renderHeader,
  chartDef,
  timeseriesOptions,
  batchTimeseries,
  timeseriesEnabled,
  renderFooter,
  chartHeight,
  chartVariant,
}: EntityMetricsCardProps<T, TTimeseries, TBatch>) {
  return (
    <Card className="entity-metrics-card h-full gap-0 py-0">
      <EntityMetricsCardHeader item={item} renderHeader={renderHeader} />
      <EntityMetricsChart
        visibilityKey={visibilityKey}
        item={item}
        window={window}
        chartDef={chartDef}
        timeseriesOptions={timeseriesOptions}
        batchTimeseries={batchTimeseries}
        timeseriesEnabled={timeseriesEnabled}
        chartHeight={chartHeight}
        chartVariant={chartVariant}
      />
      {renderFooter ? renderFooter(item) : null}
    </Card>
  );
}

export function EntityMetricsGrid<
  T,
  TTimeseries extends TimeseriesResponse = TimeseriesResponse,
  TBatch = never,
>({
  items,
  window,
  hasActiveFilter = false,
  trackedCount,
  headerTrailing,
  getKey,
  renderHeader,
  chartDef,
  timeseriesOptions,
  batchTimeseries,
  timeseriesEnabled,
  renderFooter,
  chartHeight = 220,
  chartVariant = "card",
  section,
  wrapItem,
  gridContainerClassName,
}: EntityMetricsGridConfig<T, TTimeseries, TBatch>) {
  if (trackedCount === 0) {
    return (
      <div className="entity-metrics-empty">
        <p className="text-sm text-muted-foreground">{section.emptyTracked}</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <section className="entity-metrics-section">
        <div className="entity-metrics-section-header">
          <div className="min-w-0">
            <h2 className="entity-metrics-section-title">{section.title}</h2>
            <p className="entity-metrics-section-subtitle">
              {section.emptyFiltered}
            </p>
          </div>
          {headerTrailing ? (
            <div className="w-full min-w-0 lg:w-auto">{headerTrailing}</div>
          ) : null}
        </div>
        <div className="entity-metrics-empty">
          <p className="text-sm text-muted-foreground">
            {section.emptyFilteredHint}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="entity-metrics-section">
      <div className="entity-metrics-section-header">
        <div className="min-w-0">
          <h2 className="entity-metrics-section-title">{section.title}</h2>
          <p className="entity-metrics-section-subtitle">
            {hasActiveFilter
              ? section.subtitleFiltered(items.length, trackedCount)
              : section.subtitleDefault}
          </p>
        </div>
        {headerTrailing ? (
          <div className="w-full min-w-0 lg:w-auto">{headerTrailing}</div>
        ) : null}
      </div>

      <div
        className={cn("entity-metrics-grid-container", gridContainerClassName)}
      >
        <div className="entity-metrics-grid">
          {items.map((item) => {
            const visibilityKey = getKey(item);
            const card = (
              <EntityMetricsCard
                visibilityKey={visibilityKey}
                item={item}
                window={window}
                renderHeader={renderHeader}
                chartDef={chartDef}
                timeseriesOptions={timeseriesOptions}
                batchTimeseries={batchTimeseries}
                timeseriesEnabled={timeseriesEnabled}
                renderFooter={renderFooter}
                chartHeight={chartHeight}
                chartVariant={chartVariant}
              />
            );
            if (wrapItem) {
              return (
                <Fragment key={visibilityKey}>
                  {wrapItem({ item, visibilityKey, children: card })}
                </Fragment>
              );
            }
            return (
              <div key={visibilityKey} className="min-w-0">
                {card}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function EntityCardStats({
  playersOnline,
  peaks,
}: {
  playersOnline: number | null;
  peaks: EntityPeakStats;
}) {
  const { ref, hasBeenVisible } = useIntersectionVisible();

  return (
    <div ref={ref} className="entity-card-stats">
      <div className="entity-card-stat">
        <span className="entity-card-stat-label">Now</span>
        <AnimatedStatValue
          active={hasBeenVisible}
          value={playersOnline}
          className="entity-card-stat-value"
        />
      </div>
      <div className="entity-card-stat">
        <span className="entity-card-stat-label">Peak 24h</span>
        <AnimatedStatValue
          active={hasBeenVisible}
          value={peaks.players24h}
          className="entity-card-stat-value"
        />
      </div>
      <div className="entity-card-stat">
        <span className="entity-card-stat-label">All-time</span>
        <AnimatedStatValue
          active={hasBeenVisible}
          tooltip={peakTimestampTooltip(peaks.allTime?.timestamp)}
          value={peaks.allTime?.players ?? null}
          className="entity-card-stat-value"
        />
      </div>
    </div>
  );
}
