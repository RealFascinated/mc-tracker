import { apiFetch } from "@/lib/api/client";
import type {
  EntityPeakStats,
  PlayersSummaryBase,
  TimeseriesResponse,
} from "@/lib/api/types";
import type { ServerListItem } from "@/lib/api/servers";
import { metricTimeWindowSearchParams } from "@/lib/metrics/time-window";
import type { MetricTimeWindowSearch } from "@/lib/metrics/time-window";

export type AsnsSummary = PlayersSummaryBase & {
  trackedAsns: number;
  trackedServers: number;
};

export type AsnListItem = {
  asn: string;
  asnOrg: string;
  playersOnline: number;
  serverCount: number;
  peaks: EntityPeakStats;
};

export type AsnsListResponse = {
  summary: AsnsSummary;
  asns: AsnListItem[];
};

export type AsnDetailResponse = {
  asn: string;
  asnOrg: string;
  playersOnline: number;
  serverCount: number;
  peaks: EntityPeakStats;
  summary: PlayersSummaryBase & { trackedServers: number };
  servers: ServerListItem[];
};

export type AsnTimeseriesResponse = TimeseriesResponse & {
  asn: string;
  asnOrg: string;
};

export type PerAsnTimeseriesItem = TimeseriesResponse & {
  asn: string;
  asnOrg: string;
};

export type PerAsnTimeseriesResponse = {
  from: number;
  to: number;
  asns: PerAsnTimeseriesItem[];
};

export type AsnDetailSearch = {
  asnOrg?: string;
};

export function asnDetailSearch(
  asnOrg: string,
  timeWindow: MetricTimeWindowSearch = {},
): AsnDetailSearch & MetricTimeWindowSearch {
  const trimmed = asnOrg.trim();
  return {
    ...metricTimeWindowSearchParams(timeWindow),
    ...(trimmed.length > 0 ? { asnOrg: trimmed } : {}),
  };
}

export function parseAsnOrgSearchParam(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function asnDisplayName(
  asn: Pick<AsnListItem, "asn" | "asnOrg">,
): string {
  if (asn.asnOrg) {
    return asn.asnOrg;
  }
  if (asn.asn) {
    return asn.asn;
  }
  return "Unknown network";
}

export function asnLabelOptional(
  asn: Pick<AsnListItem, "asn" | "asnOrg">,
): string | null {
  if (asn.asnOrg) {
    return asn.asnOrg;
  }
  if (asn.asn) {
    return asn.asn;
  }
  return null;
}

export function asnChartSlug(asn: string, asnOrg: string): string {
  return `${asn}-${asnOrg}`.replace(/[^a-zA-Z0-9_-]+/g, "-");
}

export function getAsns() {
  return apiFetch<AsnsListResponse>("/asns", { credentials: "omit" });
}

export function getAsn(asn: string, asnOrg = "") {
  const params = new URLSearchParams();
  if (asnOrg) {
    params.set("asnOrg", asnOrg);
  }
  const query = params.toString();
  const path = query
    ? `/asns/${encodeURIComponent(asn)}?${query}`
    : `/asns/${encodeURIComponent(asn)}`;
  return apiFetch<AsnDetailResponse>(path, { credentials: "omit" });
}

export function getAsnTimeseries(
  asn: string,
  asnOrg: string,
  from: number,
  to: number,
) {
  const params = new URLSearchParams({
    asn,
    from: String(from),
    to: String(to),
  });
  if (asnOrg) {
    params.set("asnOrg", asnOrg);
  }
  return apiFetch<AsnTimeseriesResponse>(`/asns/timeseries?${params}`, {
    credentials: "omit",
  });
}

export function getPerAsnTimeseries(from: number, to: number) {
  const params = new URLSearchParams({
    from: String(from),
    to: String(to),
  });
  return apiFetch<PerAsnTimeseriesResponse>(
    `/asns/timeseries/per-asn?${params}`,
    { credentials: "omit" },
  );
}
