import { apiFetch } from "@/lib/api/client";
import type { ServerPlatform, ServerPlatformFilter } from "@/lib/api/platform";
import type { ServerSort } from "@/lib/api/server-sort";
import type { MonitoredServerEvent } from "@/lib/api/monitored-server-events";
import type {
  EntityPeakStats,
  PartialError,
  PlayersSummaryBase,
  TimeseriesResponse,
} from "@/lib/api/types";

export type ServersSummary = PlayersSummaryBase & {
  trackedServers: number;
};

export type ServerStatus = "online" | "offline";

export type ServerStatusFilter = ServerStatus | "all";

export type ServerListItem = {
  id: string;
  name: string;
  type: ServerPlatform;
  host: string;
  port: number | null;
  asn: string;
  asnOrg: string;
  playersOnline: number | null;
  status: ServerStatus;
  favicon: string | null;
  peaks: EntityPeakStats;
  trend7d?: number | null;
  trend30d?: number | null;
};

export type ServersListResponse = {
  summary: ServersSummary;
  servers: ServerListItem[];
  /** Servers matching platform and status, before paging. */
  total: number;
  /** Servers matching platform only, ignoring the status filter. */
  totalAnyStatus: number;
  /** Online servers across the whole fleet, ignoring all filters. */
  onlineServers: number;
};

export type ServersListFilters = {
  sort: ServerSort;
  platform: ServerPlatformFilter;
  status: ServerStatusFilter;
};

export type ServersListParams = ServersListFilters & {
  limit: number;
  offset: number;
};

export type ServerTimeseriesResponse = TimeseriesResponse & {
  id: string;
  events?: MonitoredServerEvent[];
};

export type ServerSearchItem = {
  id: string;
  name: string;
  type: ServerPlatform;
  host: string;
  port: number | null;
  favicon: string | null;
  playersOnline: number | null;
  status: ServerStatus;
};

export type ServersSearchResponse = {
  servers: ServerSearchItem[];
};

export function formatServerHost(host: string, port?: number | null): string {
  const trimmed = host.trim();
  if (port == null) {
    return trimmed;
  }
  return `${trimmed}:${port}`;
}

export function getServers({
  sort,
  platform,
  status,
  limit,
  offset,
}: ServersListParams) {
  const params = new URLSearchParams({
    sort: sort.field,
    order: sort.order,
    limit: String(limit),
    offset: String(offset),
  });
  if (platform !== "all") params.set("platform", platform);
  if (status !== "all") params.set("status", status);
  return apiFetch<ServersListResponse>(`/servers?${params}`, {
    credentials: "omit",
  });
}

export function getServer(id: string) {
  return apiFetch<ServerListItem>(`/servers/${id}`, { credentials: "omit" });
}

export function searchServers(search: string, limit = 10) {
  const params = new URLSearchParams({
    search,
    limit: String(limit),
  });
  return apiFetch<ServersSearchResponse>(`/servers/search?${params}`, {
    credentials: "omit",
  });
}

export function getServerTimeseries(
  id: string,
  from: number,
  to: number,
  dailyAvg?: boolean,
  weeklyAvg?: boolean,
) {
  const params = new URLSearchParams({
    from: String(from),
    to: String(to),
  });
  if (dailyAvg) params.set("dailyAvg", "true");
  if (weeklyAvg) params.set("weeklyAvg", "true");
  return apiFetch<ServerTimeseriesResponse>(
    `/servers/${id}/timeseries?${params}`,
    { credentials: "omit" },
  );
}

export function getTotalTimeseries(from: number, to: number) {
  const params = new URLSearchParams({
    from: String(from),
    to: String(to),
  });
  return apiFetch<ServerTimeseriesResponse>(
    `/servers/timeseries/total?${params}`,
    { credentials: "omit" },
  );
}

export type PerServerTimeseriesItem = {
  id: string;
  name: string;
} & TimeseriesResponse;

export type PerServerTimeseriesResponse = {
  from: number;
  to: number;
  servers: PerServerTimeseriesItem[];
  errors: PartialError[];
};

/**
 * Fetches per-server player lanes. `maxPoints` asks the API for a coarser step
 * (peak per bucket) so small sparklines stay legible; omit it for the default resolution.
 */
export function getPerServerTimeseries(
  from: number,
  to: number,
  maxPoints?: number,
) {
  const params = new URLSearchParams({
    from: String(from),
    to: String(to),
  });
  if (maxPoints !== undefined) {
    params.set("maxPoints", String(maxPoints));
  }
  return apiFetch<PerServerTimeseriesResponse>(
    `/servers/timeseries/per-server?${params}`,
    { credentials: "omit" },
  );
}
