import { useQueryStates } from "nuqs";
import { useCallback, useMemo } from "react";

import type { MetricTimeRange } from "@/lib/metrics/range";
import {
  metricTimeWindowFromSearch,
  metricTimeWindowParsers,
} from "@/lib/metrics/time-window";
import type { MetricTimeWindow } from "@/lib/metrics/time-window";

export function useMetricTimeWindowControls(): {
  timeWindow: MetricTimeWindow;
  setPresetTimeRange: (range: MetricTimeRange) => void;
  setCustomTimeRange: (from: number, to: number) => void;
  handleZoomToRange: (from: number, to: number) => void;
} {
  const [{ range, from, to }, setSearch] = useQueryStates(
    metricTimeWindowParsers,
    { history: "replace", scroll: false },
  );

  const timeWindow = useMemo(
    () => metricTimeWindowFromSearch({ range, from, to }),
    [from, range, to],
  );

  const setPresetTimeRange = useCallback(
    (nextRange: MetricTimeRange) => {
      void setSearch({ range: nextRange, from: null, to: null });
    },
    [setSearch],
  );

  const setCustomTimeRange = useCallback(
    (nextFrom: number, nextTo: number) => {
      void setSearch({ range: null, from: nextFrom, to: nextTo });
    },
    [setSearch],
  );

  const handleZoomToRange = useCallback(
    (nextFrom: number, nextTo: number) => {
      void setSearch(
        {
          range: null,
          from: nextFrom,
          to: Math.min(nextTo, Math.floor(Date.now() / 1000)),
        },
        { history: "push" },
      );
    },
    [setSearch],
  );

  return {
    timeWindow,
    setPresetTimeRange,
    setCustomTimeRange,
    handleZoomToRange,
  };
}
