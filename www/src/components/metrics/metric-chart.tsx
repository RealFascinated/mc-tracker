import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, RefObject } from "react";
import type uPlot from "uplot";
import "uplot/dist/uPlot.min.css";

import type {
  AxisRenderConfig,
  TooltipSortEntry,
} from "@/lib/metrics/charts/types";
import type { ChartSeriesRender } from "@/lib/metrics/series";
import { stackAlignedData } from "@/lib/metrics/series";
import {
  chartLayoutForDensity,
  applyChartAxisScales,
  readAxisUnitInsets,
} from "@/lib/metrics/uplot-theme";
import type { MetricsDataWindow } from "@/lib/metrics/chart-zoom";
import {
  applyChartXWindow,
  resolveChartXWindow,
} from "@/lib/metrics/chart-zoom";
import { useMetricsChartZoom } from "@/hooks/metrics/use-metrics-chart-zoom";
import { useDashboardRefreshEpoch } from "@/hooks/use-dashboard-refresh";
import { cn } from "cnfast";
import { useTheme } from "@/hooks/use-theme";
import { useMetricChartInstance } from "@/hooks/metrics/use-metric-chart-instance";
import {
  findHoveredChartEventAnnotations,
  getChartEventAnnotationColor,
} from "@/lib/metrics/chart-event-annotations";
import type {
  ChartEventAnnotation,
  ChartEventAnnotationHover,
} from "@/lib/metrics/chart-event-annotations";

export type MetricChartMode = "line" | "stack";

const EMPTY_NEGATED: Array<boolean> = [];
const EMPTY_SERIES_RENDERS: Array<ChartSeriesRender> = [];
const EMPTY_SERIES_SPAN_GAPS: Array<boolean> = [];

type MetricChartProps = {
  data: uPlot.AlignedData;
  labels: Array<string>;
  chartAxes: Array<AxisRenderConfig>;
  seriesAxisIds: Array<string>;
  negated?: Array<boolean>;
  seriesRenders?: Array<ChartSeriesRender>;
  seriesSpanGaps?: Array<boolean>;
  seriesFormatters?: Array<(value: number) => string>;
  height?: number;
  sizeRef?: RefObject<HTMLElement | null>;
  /** API query bounds; chart x-axis uses the URL time window instead. */
  queryWindow?: MetricsDataWindow;
  mode?: MetricChartMode;
  tooltipColumnSize?: number;
  tooltipSort?: (a: TooltipSortEntry, b: TooltipSortEntry) => number;
  showTooltip?: boolean;
  compact?: boolean;
  hiddenSeries?: ReadonlySet<number>;
  sourceIndices?: Array<number>;
  hideYAxis?: boolean;
  xTime?: boolean;
  seriesColors?: Array<string>;
  seriesFills?: Array<boolean | undefined>;
  /** Size chart to a flex parent instead of a fixed pixel height. */
  fill?: boolean;
  /** Mount target when `fill` (e.g. hydration / resize observer ref). */
  mountRef?: RefObject<HTMLDivElement | null>;
  /** Legend row sits directly above the plot; use tighter top padding. */
  inlineLegend?: boolean;
  eventAnnotations?: ChartEventAnnotation[];
  showAnnotations?: boolean;
};

const axisUnitClassName =
  "pointer-events-none absolute top-0.5 z-10 text-[10px] font-medium leading-none text-muted-foreground";

function MetricChart({
  data,
  labels,
  chartAxes,
  seriesAxisIds,
  negated = EMPTY_NEGATED,
  seriesRenders = EMPTY_SERIES_RENDERS,
  seriesSpanGaps = EMPTY_SERIES_SPAN_GAPS,
  seriesFormatters,
  height = 260,
  sizeRef,
  queryWindow: _queryWindow,
  mode = "line",
  tooltipColumnSize,
  tooltipSort,
  showTooltip = true,
  compact = false,
  hiddenSeries,
  sourceIndices,
  hideYAxis = false,
  xTime = true,
  seriesColors,
  seriesFills,
  fill = false,
  mountRef,
  inlineLegend = false,
  eventAnnotations,
  showAnnotations = true,
}: MetricChartProps) {
  const localContainerRef = useRef<HTMLDivElement>(null);
  const containerRef = mountRef ?? localContainerRef;
  const chartRef = useRef<uPlot | null>(null);
  const annotationTooltipRef = useRef<HTMLDivElement>(null);
  const eventAnnotationsRef = useRef(eventAnnotations);
  const showAnnotationsRef = useRef(showAnnotations);
  eventAnnotationsRef.current = eventAnnotations;
  showAnnotationsRef.current = showAnnotations;
  const [annotationHover, setAnnotationHover] =
    useState<ChartEventAnnotationHover | null>(null);
  const seriesFormattersRef = useRef(seriesFormatters);
  const dataRef = useRef(data);
  const hiddenSeriesRef = useRef(hiddenSeries);
  const sourceIndicesRef = useRef(sourceIndices);
  const chartZoom = useMetricsChartZoom();
  const epochAnchor = useDashboardRefreshEpoch();
  const { resolvedTheme } = useTheme();
  const applySeriesVisibilityRef = useRef<(chart: uPlot) => void>(() => {});
  const syncUnitInsetsRef = useRef<(chart: uPlot) => void>(() => {});
  const getXWindowRef = useRef<() => MetricsDataWindow | undefined>(
    () => undefined,
  );
  const [unitInsets, setUnitInsets] = useState({ left: 10, right: 14 });
  const [layoutDensity, setLayoutDensity] = useState<"normal" | "compact">(
    "normal",
  );
  const layoutDensityRef = useRef(layoutDensity);
  const yMaxFloorRef = useRef<Map<string, number> | null>(null);
  if (yMaxFloorRef.current === null) {
    yMaxFloorRef.current = new Map();
  }
  const activeLayout = chartLayoutForDensity(layoutDensity);
  const labelsKey = labels.join("\0");
  const negatedKey = negated.map(String).join("\0");
  const seriesAxisIdsKey = seriesAxisIds.join("\0");
  const seriesRendersKey = seriesRenders.join("\0");
  const seriesSpanGapsKey = seriesSpanGaps.map(String).join("\0");
  const seriesFillsKey =
    seriesFills?.map((seriesFill) => String(seriesFill)).join("\0") ?? "";
  const chartAxesKey = chartAxes
    .map(
      (axis) =>
        `${axis.id}:${axis.visible}:${axis.side}:${axis.yRange.min ?? ""}:${axis.yRange.autoMin ?? false}`,
    )
    .join("|");
  const displayAxes = useMemo(
    () =>
      chartAxes.map((axis) => {
        if (axis.yRange.max == null) return axis;
        const computed = axis.yRange.max;
        const prev = yMaxFloorRef.current!.get(axis.id) ?? 0;
        const max =
          computed < prev * 0.85 ? computed : Math.max(prev, computed);
        yMaxFloorRef.current!.set(axis.id, max);
        if (max === axis.yRange.max) return axis;
        return { ...axis, yRange: { ...axis.yRange, max } };
      }),
    [chartAxes],
  );
  const stacked = mode === "stack";
  const bidirectional = negated.some(Boolean);
  const reserveUnitLabels = !compact && chartAxes.some((axis) => axis.visible);

  const timeWindow = chartZoom?.window ?? null;
  const xWindow = useMemo(() => {
    if (!timeWindow) {
      return undefined;
    }
    return resolveChartXWindow(timeWindow, epochAnchor);
  }, [timeWindow, epochAnchor]);

  const unitLabels = useMemo(() => {
    const axisLabels: Array<{ id: string; side: string; label: string }> = [];
    for (const axis of displayAxes) {
      if (!axis.visible) {
        continue;
      }
      const label = axis.format.axisUnitLabel(Math.abs(axis.yRange.max ?? 1));
      if (label) {
        axisLabels.push({ id: axis.id, side: axis.side, label });
      }
    }
    return axisLabels;
  }, [displayAxes]);

  const prepared = useMemo(() => {
    if (!stacked) return { data, bands: undefined };
    const result = stackAlignedData(data);
    return { data: result.data, bands: result.bands };
  }, [data, stacked]);

  const lastAppliedDataRef = useRef(prepared.data);
  const lastAppliedXWindowKeyRef = useRef<string | null>(
    xWindow ? `${xWindow.from}:${xWindow.to}` : null,
  );
  const preparedDataRef = useRef(prepared.data);
  const preparedBandsRef = useRef(prepared.bands);
  preparedDataRef.current = prepared.data;
  preparedBandsRef.current = prepared.bands;
  const bandsKey =
    prepared.bands?.map((band) => band.series.join(":")).join("|") ?? "";

  seriesFormattersRef.current = seriesFormatters;
  dataRef.current = prepared.data;
  hiddenSeriesRef.current = hiddenSeries;
  sourceIndicesRef.current = sourceIndices;

  const applySeriesVisibility = useCallback(
    (chart: uPlot) => {
      const indices =
        sourceIndicesRef.current ?? labels.map((_, index) => index);
      for (let j = 0; j < labels.length; j++) {
        chart.setSeries(j + 1, {
          show: !hiddenSeriesRef.current?.has(indices[j]),
        });
      }
    },
    [labels],
  );

  const syncUnitInsets = useCallback(
    (chart: uPlot) => {
      const next = readAxisUnitInsets(chart, displayAxes);
      setUnitInsets((current) =>
        current.left === next.left && current.right === next.right
          ? current
          : next,
      );
    },
    [displayAxes],
  );

  applySeriesVisibilityRef.current = applySeriesVisibility;
  syncUnitInsetsRef.current = syncUnitInsets;
  getXWindowRef.current = () => xWindow;

  useMetricChartInstance({
    containerRef,
    chartRef,
    seriesFormattersRef,
    dataRef,
    hiddenSeriesRef,
    sourceIndicesRef,
    layoutDensityRef,
    applySeriesVisibilityRef,
    syncUnitInsetsRef,
    getXWindowRef,
    resolvedTheme,
    labels,
    labelsKey,
    chartAxes: displayAxes,
    chartAxesKey,
    seriesAxisIds,
    seriesAxisIdsKey,
    negated,
    negatedKey,
    seriesRenders,
    seriesRendersKey,
    seriesSpanGaps,
    seriesSpanGapsKey,
    seriesColors,
    seriesFills,
    seriesFillsKey,
    height,
    sizeRef,
    stacked,
    preparedDataRef,
    preparedBandsRef,
    bandsKey,
    bidirectional,
    compact,
    hideYAxis,
    xTime,
    reserveUnitLabels,
    showTooltip,
    tooltipColumnSize,
    tooltipSort,
    setLayoutDensity,
    inlineLegend,
    eventAnnotationsRef,
    showAnnotationsRef,
  });

  const handleAnnotationHover = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const chart = chartRef.current;
      const annotations = showAnnotationsRef.current
        ? eventAnnotationsRef.current
        : undefined;
      if (!chart || !annotations?.length) {
        setAnnotationHover(null);
        return;
      }

      const hover = findHoveredChartEventAnnotations(
        chart,
        annotations,
        event.clientX,
      );
      if (!hover) {
        setAnnotationHover(null);
        return;
      }

      setAnnotationHover(hover);
      chart.setCursor({ left: -10, top: -10 }, false);
    },
    [],
  );

  const handleChartMouseLeave = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const next = event.relatedTarget;
      if (
        next instanceof Node &&
        annotationTooltipRef.current?.contains(next)
      ) {
        return;
      }
      setAnnotationHover(null);
    },
    [],
  );

  useLayoutEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    if (!showAnnotations) {
      setAnnotationHover(null);
      chart.setCursor({ left: -10, top: -10 }, false);
    }

    // Repaint only — default redraw() rebuilds x scale/paths and can blank series.
    chart.redraw(false);
  }, [showAnnotations]);

  useLayoutEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    if (prepared.data !== lastAppliedDataRef.current) {
      chart.setData(prepared.data);
      applyChartAxisScales(chart, displayAxes, bidirectional);
      lastAppliedDataRef.current = prepared.data;
    }
    if (xWindow) {
      const key = `${xWindow.from}:${xWindow.to}`;
      if (key !== lastAppliedXWindowKeyRef.current) {
        applyChartXWindow(chart, xWindow);
        lastAppliedXWindowKeyRef.current = key;
      }
    }
    syncUnitInsets(chart);
  }, [
    bidirectional,
    displayAxes,
    prepared.data,
    resolvedTheme,
    syncUnitInsets,
    xWindow,
  ]);

  useLayoutEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    applySeriesVisibility(chart);
  }, [applySeriesVisibility, hiddenSeries, labelsKey, sourceIndices]);

  const leftUnit = unitLabels.find((entry) => entry.side === "left");
  const rightUnits = unitLabels.filter((entry) => entry.side === "right");

  return (
    <div
      className={cn(
        "relative w-full",
        fill ? "flex min-h-0 flex-1 flex-col" : "h-full",
      )}
      onMouseMove={
        showAnnotations && eventAnnotations?.length
          ? handleAnnotationHover
          : undefined
      }
      onMouseLeave={
        showAnnotations && eventAnnotations?.length
          ? handleChartMouseLeave
          : undefined
      }
    >
      {reserveUnitLabels && leftUnit ? (
        <span className={axisUnitClassName} style={{ left: unitInsets.left }}>
          {leftUnit.label}
        </span>
      ) : null}
      {reserveUnitLabels
        ? rightUnits.map((entry, index) => (
            <span
              key={entry.id}
              className={cn(axisUnitClassName, "text-right")}
              style={{
                right:
                  unitInsets.right +
                  index * (activeLayout.density === "compact" ? 20 : 28),
              }}
            >
              {entry.label}
            </span>
          ))
        : null}
      <div
        ref={containerRef}
        className={cn("w-full", fill ? "min-h-0 flex-1" : "h-full")}
      />
      {annotationHover ? (
        <div
          ref={annotationTooltipRef}
          className={cn(
            "fixed z-[60] max-h-48 w-max whitespace-nowrap -translate-x-1/2 -translate-y-1/2 overscroll-contain overflow-y-auto rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs font-medium leading-snug text-popover-foreground shadow-lg",
            annotationHover.annotations.length > 1 && "pointer-events-auto",
          )}
          style={{
            left: annotationHover.position.left,
            top: annotationHover.position.top,
          }}
          onMouseLeave={() => setAnnotationHover(null)}
        >
          <ul className="flex flex-col gap-1">
            {annotationHover.annotations.map((annotation, index) => (
              <li
                key={`${annotation.timestamp}-${annotation.label}-${index}`}
                className="border-l-[3px] pl-2"
                style={{
                  borderLeftColor: getChartEventAnnotationColor(
                    annotation.eventType,
                  ),
                }}
              >
                {annotation.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export { MetricChart };
