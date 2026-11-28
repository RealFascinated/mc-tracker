import { queryOptions } from "@tanstack/react-query";

import { createListQueryOptions } from "@/lib/api/list-query";
import {
  getAsn,
  getAsnTimeseries,
  getAsns,
  getPerAsnTimeseries,
} from "@/lib/api/asns";
import {
  asnQueryKey,
  asnsPerAsnTimeseriesQueryKey,
  asnsQueryKey,
  asnsTimeseriesQueryKey,
} from "@/lib/api/query-keys";
import type { MetricTimeWindow } from "@/lib/metrics/time-window";
import {
  metricTimeWindowQueryKey,
  metricTimeWindowToEpochWindow,
} from "@/lib/metrics/time-window";

export {
  asnQueryKey,
  asnsPerAsnTimeseriesQueryKey,
  asnsQueryKey,
  asnsTimeseriesQueryKey,
};

export const asnsQueryOptions = createListQueryOptions({
  queryKey: asnsQueryKey,
  fetch: getAsns,
});

export function asnQueryOptions(asn: string, asnOrg: string) {
  return queryOptions({
    queryKey: [...asnQueryKey, asn, asnOrg] as const,
    queryFn: () => getAsn(asn, asnOrg),
    enabled: asn.length > 0,
  });
}

export function perAsnTimeseriesQueryOptions(window: MetricTimeWindow) {
  return queryOptions({
    queryKey: [
      ...asnsPerAsnTimeseriesQueryKey,
      metricTimeWindowQueryKey(window),
    ] as const,
    queryFn: () => {
      const { from, to } = metricTimeWindowToEpochWindow(window);
      return getPerAsnTimeseries(from, to);
    },
  });
}

export function asnTimeseriesQueryOptions(
  asn: string,
  asnOrg: string,
  window: MetricTimeWindow,
) {
  return queryOptions({
    queryKey: [
      ...asnsTimeseriesQueryKey,
      asn,
      asnOrg,
      metricTimeWindowQueryKey(window),
    ] as const,
    queryFn: () => {
      const { from, to } = metricTimeWindowToEpochWindow(window);
      return getAsnTimeseries(asn, asnOrg, from, to);
    },
    enabled: asn.length > 0,
  });
}
