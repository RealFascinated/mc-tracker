import { useQueryStates } from "nuqs";
import { useMemo } from "react";

import {
  metricTimeWindowParsers,
  metricTimeWindowSearchParams,
} from "@/lib/metrics/time-window";

export function useMetricTimeWindowLinkSearch() {
  const [search] = useQueryStates(metricTimeWindowParsers);
  const { range, from, to } = search;
  return useMemo(
    () => metricTimeWindowSearchParams({ range, from, to }),
    [from, range, to],
  );
}
