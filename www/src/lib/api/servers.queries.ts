import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from "@tanstack/react-query";

import {
  getServer,
  getServerTimeseries,
  getServers,
  getTotalTimeseries,
  getPerServerTimeseries,
  searchServers,
} from "@/lib/api/servers";
import type { ServersListFilters, ServersListParams } from "@/lib/api/servers";
import { DEFAULT_SERVER_SORT } from "@/lib/api/server-sort";
import { LIST_PAGE_SIZE, nextOffset } from "@/lib/api/list-query";
import {
  serverQueryKey,
  serversQueryKey,
  serversSearchQueryKey,
  serversTimeseriesQueryKey,
} from "@/lib/api/query-keys";
import type { MetricTimeWindow } from "@/lib/metrics/time-window";
import {
  metricTimeWindowQueryKey,
  metricTimeWindowToEpochWindow,
} from "@/lib/metrics/time-window";

export { serverQueryKey, serversQueryKey, serversTimeseriesQueryKey };

export function serversQueryOptions(params: ServersListParams) {
  return queryOptions({
    queryKey: [...serversQueryKey, "page", params] as const,
    queryFn: () => getServers(params),
    placeholderData: keepPreviousData,
  });
}

/** One-row page of the unfiltered list, for its fleet-wide summary fields. */
export function serversSummaryQueryOptions() {
  return serversQueryOptions({
    sort: DEFAULT_SERVER_SORT,
    platform: "all",
    status: "all",
    limit: 1,
    offset: 0,
  });
}

export function serversInfiniteQueryOptions(filters: ServersListFilters) {
  return infiniteQueryOptions({
    queryKey: [...serversQueryKey, "infinite", filters] as const,
    queryFn: ({ pageParam }) =>
      getServers({ ...filters, limit: LIST_PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      nextOffset(
        pages.reduce((count, page) => count + page.servers.length, 0),
        lastPage.total,
      ),
    placeholderData: keepPreviousData,
  });
}

export function serverQueryOptions(id: string) {
  return queryOptions({
    queryKey: [...serverQueryKey, id] as const,
    queryFn: () => getServer(id),
    enabled: id.length > 0,
  });
}

export function serversSearchQueryOptions(search: string, limit = 10) {
  const trimmed = search.trim();
  return queryOptions({
    queryKey: [...serversSearchQueryKey, { search: trimmed, limit }] as const,
    queryFn: () => searchServers(trimmed, limit),
    enabled: trimmed.length > 0,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function serverTimeseriesQueryOptions(
  id: string,
  window: MetricTimeWindow,
  dailyAvg?: boolean,
  weeklyAvg?: boolean,
) {
  return queryOptions({
    queryKey: [
      ...serversTimeseriesQueryKey,
      id,
      metricTimeWindowQueryKey(window),
      { dailyAvg, weeklyAvg },
    ] as const,
    queryFn: () => {
      const { from, to } = metricTimeWindowToEpochWindow(window);
      return getServerTimeseries(id, from, to, dailyAvg, weeklyAvg);
    },
    enabled: id.length > 0,
    placeholderData: keepPreviousData,
  });
}

export function totalTimeseriesQueryOptions(window: MetricTimeWindow) {
  return queryOptions({
    queryKey: [
      ...serversTimeseriesQueryKey,
      "total",
      metricTimeWindowQueryKey(window),
    ] as const,
    queryFn: () => {
      const { from, to } = metricTimeWindowToEpochWindow(window);
      return getTotalTimeseries(from, to);
    },
    placeholderData: keepPreviousData,
  });
}

export function perServerTimeseriesQueryOptions(
  window: MetricTimeWindow,
  maxPoints?: number,
) {
  return queryOptions({
    queryKey: [
      ...serversTimeseriesQueryKey,
      "per-server",
      metricTimeWindowQueryKey(window),
      maxPoints ?? "default",
    ] as const,
    queryFn: () => {
      const { from, to } = metricTimeWindowToEpochWindow(window);
      return getPerServerTimeseries(from, to, maxPoints);
    },
    placeholderData: keepPreviousData,
  });
}
