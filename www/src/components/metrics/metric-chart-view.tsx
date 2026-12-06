import { useMemo, useRef } from "react";

import type { MetricTimeSeries } from "@/lib/api/metric-timeseries";
import type { ChartDefinition } from "@/lib/metrics/charts/types";
import type { ChartEventAnnotation } from "@/lib/metrics/chart-event-annotations";
import type { MetricChartMode } from "@/components/metrics/metric-chart";
import { MetricChart } from "@/components/metrics/metric-chart";
import { MetricChartCard } from "@/components/metrics/metric-chart-card";
import { ChartEmpty } from "@/components/metrics/chart-empty";
import { buildChartConfig } from "@/lib/metrics/build-chart-config";
import { resolveChartSeriesColor } from "@/lib/metrics/chart-colors";
import { buildMultiSeriesData } from "@/lib/metrics/series";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "cnfast";

type MetricChartViewProps = {
  def: ChartDefinition;
  data: MetricTimeSeries;
  className?: string;
  height?: number;
  hideHeader?: boolean;
  hideLegend?: boolean;
  showCurrentValues?: boolean;
  flush?: boolean;
  emptyMessage?: string;
  variant?: "card" | "sparkline";
  hydrateWhen?: boolean;
  eventAnnotations?: ChartEventAnnotation[];
  showAnnotations?: boolean;
  mode?: MetricChartMode;
};

function MetricChartView({
  def,
  data,
  className,
  height,
  hideHeader,
  hideLegend,
  showCurrentValues,
  flush,
  emptyMessage = "No data yet.",
  variant = "card",
  hydrateWhen,
  eventAnnotations,
  showAnnotations,
  mode,
}: MetricChartViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const config = useMemo(() => buildChartConfig(def, data), [def, data]);
  const queryWindow = useMemo(
    (): { from: number; to: number } | undefined =>
      data.from > 0 && data.to > data.from
        ? { from: data.from, to: data.to }
        : undefined,
    [data.from, data.to],
  );

  if (!config) {
    return (
      <ChartEmpty
        message={emptyMessage}
        className={className}
        height={variant === "sparkline" ? 64 : (height ?? 220)}
      />
    );
  }

  if (variant === "sparkline") {
    const sparklineHeight = height ?? 64;
    const built = buildMultiSeriesData(config.timestamps, config.series);
    if (!built) {
      return (
        <div
          className={cn(
            "animate-pulse bg-muted/40 motion-reduce:animate-none",
            className,
          )}
          style={{ height: sparklineHeight }}
          aria-hidden
        />
      );
    }

    const seriesAxisIds = built.sourceIndices.map(
      (index) => config.series[index]?.axis ?? "left",
    );
    const seriesColors = built.sourceIndices.map((sourceIndex) =>
      resolveChartSeriesColor(
        config.series[sourceIndex]?.color,
        sourceIndex,
        resolvedTheme,
      ),
    );

    return (
      <div ref={containerRef} className={cn("relative", className)}>
        <MetricChart
          sizeRef={containerRef}
          data={built.data}
          labels={built.labels}
          chartAxes={config.axes}
          seriesAxisIds={seriesAxisIds}
          seriesColors={seriesColors}
          negated={built.negated}
          seriesRenders={built.renders}
          seriesSpanGaps={built.spanGaps}
          seriesFormatters={config.seriesFormatters}
          queryWindow={queryWindow}
          height={sparklineHeight}
          showTooltip={false}
          compact
          hideYAxis
        />
      </div>
    );
  }

  return (
    <div className={className}>
      <MetricChartCard
        config={config}
        height={height}
        hideHeader={hideHeader}
        hideLegend={hideLegend}
        showCurrentValues={showCurrentValues}
        flush={flush}
        hydrateWhen={hydrateWhen}
        queryWindow={queryWindow}
        eventAnnotations={eventAnnotations}
        showAnnotations={showAnnotations}
        mode={mode}
      />
    </div>
  );
}

export { MetricChartView };
