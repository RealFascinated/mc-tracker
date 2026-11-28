import { Link } from "@tanstack/react-router";
import { Network } from "lucide-react";
import type { ReactNode } from "react";

import { EntityMetricsGrid } from "@/components/dashboard/grids/entity-metrics-grid";
import { StatValueTooltip } from "@/components/dashboard/stats/stat-value-tooltip";
import { useMetricTimeWindowLinkSearch } from "@/hooks/metrics/use-metric-time-window-link-search";
import type { AsnListItem, AsnTimeseriesResponse } from "@/lib/api/asns";
import { asnChartSlug, asnDetailSearch, asnDisplayName } from "@/lib/api/asns";
import { asnTimeseriesQueryOptions } from "@/lib/api/asns.queries";
import { toVisibleTimeseriesOptions } from "@/lib/api/visible-timeseries-options";
import { formatPlayers, peakTimestampTooltip } from "@/lib/formatter";
import { createServerPlayersChart } from "@/lib/metrics/charts/players";
import type { MetricTimeWindow } from "@/lib/metrics/time-window";

const ASN_CARD_CHART_HEIGHT = 88;

const statLabelClassName = "mb-0.5 text-xs text-muted-foreground";
const statValueClassName =
  "font-mono text-[13px] font-medium tabular-nums text-foreground";

type AsnMetricsGridProps = {
  asns: AsnListItem[];
  window: MetricTimeWindow;
  trackedAsns: number;
  headerTrailing?: ReactNode;
  footer?: ReactNode;
};

function AsnMetricsCardHeader({ asn }: { asn: AsnListItem }) {
  const timeWindowSearch = useMetricTimeWindowLinkSearch();

  return (
    <div className="flex flex-col gap-3 px-3.5 pt-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex size-[34px] shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Network className="size-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            {asn.asn ? (
              <Link
                to="/asns/$asn"
                params={{ asn: asn.asn }}
                search={asnDetailSearch(asn.asnOrg, timeWindowSearch)}
                className="link-underline-animate link-underline-animate--primary entity-metrics-name min-w-0 transition-colors hover:text-primary dark:hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:focus-visible:ring-primary"
              >
                {asnDisplayName(asn)}
              </Link>
            ) : (
              <div className="entity-metrics-name">{asnDisplayName(asn)}</div>
            )}
          </div>
          <div className="min-w-0">
            <div className="block max-w-full truncate font-mono text-[11px] text-muted-foreground">
              {asn.asn || "Unknown ASN"}
            </div>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 items-baseline gap-1.5">
        <span className="font-mono text-[26px] leading-none font-semibold tracking-tight tabular-nums">
          {formatPlayers(asn.playersOnline)}
        </span>
      </div>
    </div>
  );
}

function AsnMetricsCardFooter({ asn }: { asn: AsnListItem }) {
  return (
    <div className="grid grid-cols-3 gap-2 border-t border-border px-3.5 pt-2.5 pb-3">
      <div className="min-w-0">
        <div className={statLabelClassName}>Peak 24h</div>
        <div className={statValueClassName}>
          {formatPlayers(asn.peaks.players24h)}
        </div>
      </div>
      <div className="min-w-0">
        <div className={statLabelClassName}>All-time</div>
        <StatValueTooltip
          value={formatPlayers(asn.peaks.allTime?.players ?? null)}
          tooltip={peakTimestampTooltip(asn.peaks.allTime?.timestamp)}
          className={statValueClassName}
        />
      </div>
      <div className="min-w-0">
        <div className={statLabelClassName}>Servers</div>
        <div className={statValueClassName}>
          {formatPlayers(asn.serverCount)}
        </div>
      </div>
    </div>
  );
}

export function AsnMetricsGrid({
  asns,
  window,
  trackedAsns,
  headerTrailing,
  footer,
}: AsnMetricsGridProps) {
  return (
    <div className="flex flex-col gap-3">
      <EntityMetricsGrid<AsnListItem, AsnTimeseriesResponse>
        items={asns}
        window={window}
        trackedCount={trackedAsns}
        getKey={(asn) => `${asn.asn}\u0000${asn.asnOrg}`}
        renderHeader={(asn) => <AsnMetricsCardHeader asn={asn} />}
        renderFooter={(asn) => <AsnMetricsCardFooter asn={asn} />}
        chartHeight={ASN_CARD_CHART_HEIGHT}
        chartVariant="sparkline"
        chartDef={(asn) => {
          const slug = asnChartSlug(asn.asn, asn.asnOrg);
          return createServerPlayersChart(`asn-players-${slug}`, "autoMin");
        }}
        timeseriesOptions={(asn, timeWindow) =>
          toVisibleTimeseriesOptions(
            asnTimeseriesQueryOptions(asn.asn, asn.asnOrg, timeWindow),
          )
        }
        timeseriesEnabled={(asn) => asn.asn.length > 0}
        headerTrailing={headerTrailing}
        section={{
          title: "Networks",
          subtitleDefault: "Ranked by current players",
          subtitleFiltered: (shown, total) =>
            `Showing ${shown} of ${total} networks`,
          emptyTracked: "No networks are being tracked yet.",
          emptyFiltered: "No networks to show.",
          emptyFilteredHint: "Networks appear here once servers are tracked.",
        }}
      />
      {footer}
    </div>
  );
}
