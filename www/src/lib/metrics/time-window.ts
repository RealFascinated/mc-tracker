import { parseAsInteger, parseAsStringLiteral } from "nuqs";

import type { MetricTimeRange } from "@/lib/metrics/range";
import {
  DEFAULT_METRIC_TIME_RANGE,
  getMetricRangeOption,
  METRIC_RANGE_LOOKBACK_SECONDS,
  METRIC_RANGE_OPTIONS,
} from "@/lib/metrics/range";
import {
  formatEpochRangeLabel,
  formatEpochRangeParts,
  formatMonthDay,
  isSameCalendarDay,
} from "@/lib/formatter";
import {
  METRIC_WINDOW_MAX_SPAN_SECONDS,
  METRIC_WINDOW_MIN_SPAN_SECONDS,
} from "@/lib/metrics/window-policy";

export type MetricTimeWindow =
  | { kind: "preset"; range: MetricTimeRange }
  | { kind: "custom"; from: number; to: number };

export type MetricTimeWindowSearch = {
  range?: MetricTimeRange | null;
  from?: number | null;
  to?: number | null;
};

export type MetricTimeWindowLinkSearch = {
  range?: MetricTimeRange;
  from?: number;
  to?: number;
};

export const metricTimeWindowParsers = {
  range: parseAsStringLiteral(
    METRIC_RANGE_OPTIONS.map((option) => option.value),
  ).withDefault(DEFAULT_METRIC_TIME_RANGE),
  from: parseAsInteger,
  to: parseAsInteger,
};

export function validateMetricEpochWindow(
  from: number,
  to: number,
  now = Math.floor(Date.now() / 1000),
): string | undefined {
  if (!Number.isFinite(from) || !Number.isFinite(to)) {
    return "Enter valid start and end times.";
  }

  const clampedTo = Math.min(to, now);
  if (from >= clampedTo) {
    return "Start time must be before end time.";
  }

  const span = clampedTo - from;
  if (span < METRIC_WINDOW_MIN_SPAN_SECONDS) {
    return "Range must be at least 5 minutes.";
  }

  if (span > METRIC_WINDOW_MAX_SPAN_SECONDS) {
    return "Range must be at most 10 years.";
  }

  return undefined;
}

export function metricTimeWindowSearchParams(search: MetricTimeWindowSearch): {
  range?: MetricTimeRange;
  from?: number;
  to?: number;
} {
  const window = metricTimeWindowFromSearch(search);
  if (window.kind === "custom") {
    return { from: window.from, to: window.to };
  }

  if (window.range === DEFAULT_METRIC_TIME_RANGE) {
    return {};
  }

  return { range: window.range };
}

export function metricTimeWindowFromSearch(
  search: MetricTimeWindowSearch,
): MetricTimeWindow {
  const { range, from, to } = search;
  if (from != null && to != null) {
    const error = validateMetricEpochWindow(from, to);
    if (!error) {
      return {
        kind: "custom",
        from,
        to: Math.min(to, Math.floor(Date.now() / 1000)),
      };
    }
  }

  return {
    kind: "preset",
    range: range ?? DEFAULT_METRIC_TIME_RANGE,
  };
}

export function metricTimeWindowToEpochWindow(
  window: MetricTimeWindow,
  now = Math.floor(Date.now() / 1000),
): {
  from: number;
  to: number;
} {
  if (window.kind === "custom") {
    const to = Math.min(window.to, now);
    return { from: window.from, to };
  }

  const from = now - METRIC_RANGE_LOOKBACK_SECONDS[window.range];
  return { from, to: now };
}

export function metricTimeWindowToSummaryBounds(window: MetricTimeWindow): {
  from: string;
  to: string;
} {
  const { from, to } = metricTimeWindowToEpochWindow(window);
  return { from: String(from), to: String(to) };
}

export function metricTimeWindowQueryKey(
  window: MetricTimeWindow,
): string | number[] {
  if (window.kind === "preset") {
    return window.range;
  }

  return [window.from, window.to];
}

export function formatMetricTimeWindowLabel(window: MetricTimeWindow): string {
  if (window.kind === "preset") {
    return getMetricRangeOption(window.range).label;
  }

  return formatEpochRangeLabel(window.from, window.to);
}

export function formatMetricTimeWindowShortLabel(
  window: MetricTimeWindow,
): string {
  if (window.kind === "preset") {
    return getMetricRangeOption(window.range).shortLabel;
  }

  const startDate = new Date(window.from * 1000);
  const endDate = new Date(window.to * 1000);

  if (isSameCalendarDay(startDate, endDate)) {
    const { span } = formatEpochRangeParts(window.from, window.to);
    return span ?? formatMonthDay(startDate);
  }

  return `${formatMonthDay(startDate)} – ${formatMonthDay(endDate)}`;
}

export function isPresetMetricTimeWindow(
  window: MetricTimeWindow,
  range: MetricTimeRange,
): boolean {
  return window.kind === "preset" && window.range === range;
}
