import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from "@tanstack/react-query";

import type { AsnSort } from "@/lib/api/asn-sort";
import { LIST_PAGE_SIZE, nextOffset } from "@/lib/api/list-query";
import type { AsnsListParams } from "@/lib/api/asns";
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

export function asnsQueryOptions(params: AsnsListParams) {
  return queryOptions({
    queryKey: [...asnsQueryKey, "page", params] as const,
    queryFn: () => getAsns(params),
    placeholderData: keepPreviousData,
  });
}

export function asnsInfiniteQueryOptions(sort: AsnSort) {
  return infiniteQueryOptions({
    queryKey: [...asnsQueryKey, "infinite", sort] as const,
    queryFn: ({ pageParam }) =>
      getAsns({ sort, limit: LIST_PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      nextOffset(
        pages.reduce((count, page) => count + page.asns.length, 0),
        lastPage.total,
      ),
    placeholderData: keepPreviousData,
  });
}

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
