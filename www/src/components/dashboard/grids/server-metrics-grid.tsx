import { useCallback, useMemo } from "react";
import type { ReactNode } from "react";

import { EntityMetricsGrid } from "@/components/dashboard/grids/entity-metrics-grid";
import type {
  EntityMetricsBatchTimeseries,
  EntityMetricsSectionCopy,
} from "@/components/dashboard/grids/entity-metrics-grid";
import { ServerIdentityHeader } from "@/components/dashboard/server/identity-header";
import { ServerPinButton } from "@/components/dashboard/server/pin-button";
import { ServerPlatformFilterToggle } from "@/components/dashboard/server/platform-filter-toggle";
import { ServerSortToggle } from "@/components/dashboard/server/sort-toggle";
import { ServerCardFooter } from "@/components/dashboard/server/server-card-footer";
import { platformFilterEmptyCopy } from "@/lib/api/platform";
import type { ServerPlatformFilter } from "@/lib/api/platform";
import type { ServerSort } from "@/lib/api/server-sort";
import type {
  PerServerTimeseriesResponse,
  ServerListItem,
  ServerTimeseriesResponse,
} from "@/lib/api/servers";
import { perServerTimeseriesQueryOptions } from "@/lib/api/servers.queries";
import { toVisibleTimeseriesOptions } from "@/lib/api/visible-timeseries-options";
import {
  createServerPlayersChart,
  OFFLINE_CHART_COLOR,
} from "@/lib/metrics/charts/players";
import type { MetricTimeWindow } from "@/lib/metrics/time-window";

const SERVER_CARD_CHART_HEIGHT = 88;
/** Sparkline point budget: keeps long ranges readable instead of a dense blob. */
const SERVER_CARD_SPARKLINE_MAX_POINTS = 150;

type ServerMetricsGridProps = {
  servers: ServerListItem[];
  window: MetricTimeWindow;
  trackedServers: number;
  hasActiveFilter?: boolean;
  headerTrailing?: ReactNode;
  /** Legacy internal controls, used by the ASN detail page. */
  platformFilter?: ServerPlatformFilter;
  onPlatformFilterChange?: (platform: ServerPlatformFilter) => void;
  sort?: ServerSort;
  onSortChange?: (sort: ServerSort) => void;
  footer?: ReactNode;
  section?: EntityMetricsSectionCopy;
  pinnedServerIds?: ReadonlySet<string>;
  showPinButtons?: boolean;
};

function ServerMetricsGridHeader({
  server,
  showPinButtons,
  pinnedServerIds,
}: {
  server: ServerListItem;
  showPinButtons: boolean;
  pinnedServerIds?: ReadonlySet<string>;
}) {
  const trailing = useMemo(() => {
    if (!showPinButtons) {
      return undefined;
    }

    return (
      <ServerPinButton
        serverId={server.id}
        isPinned={pinnedServerIds?.has(server.id) ?? false}
      />
    );
  }, [pinnedServerIds, server.id, showPinButtons]);

  return (
    <ServerIdentityHeader server={server} linkToDetail trailing={trailing} />
  );
}

const defaultSection: EntityMetricsSectionCopy = {
  title: "Servers",
  subtitleDefault: "Ranked by current players",
  subtitleFiltered: (shown: number, total: number) =>
    `Showing ${shown} of ${total} servers`,
  emptyTracked: "No servers are being tracked yet.",
  emptyFiltered: platformFilterEmptyCopy("all").emptyFiltered,
  emptyFilteredHint: platformFilterEmptyCopy("all").emptyFilteredHint,
};

export function ServerMetricsGrid({
  servers,
  window,
  trackedServers,
  hasActiveFilter,
  headerTrailing,
  platformFilter,
  onPlatformFilterChange,
  sort,
  onSortChange,
  footer,
  section,
  pinnedServerIds,
  showPinButtons = false,
}: ServerMetricsGridProps) {
  const controls =
    headerTrailing ??
    (platformFilter && onPlatformFilterChange && sort && onSortChange ? (
      <div className="flex flex-wrap items-center gap-2">
        <ServerSortToggle value={sort} onValueChange={onSortChange} />
        <ServerPlatformFilterToggle
          value={platformFilter}
          onValueChange={onPlatformFilterChange}
        />
      </div>
    ) : undefined);
  const activeFilter =
    hasActiveFilter ??
    (platformFilter !== undefined && platformFilter !== "all");
  const renderHeader = useCallback(
    (server: ServerListItem) => (
      <ServerMetricsGridHeader
        server={server}
        showPinButtons={showPinButtons}
        pinnedServerIds={pinnedServerIds}
      />
    ),
    [pinnedServerIds, showPinButtons],
  );
  const renderFooter = useCallback(
    (server: ServerListItem) => <ServerCardFooter server={server} />,
    [],
  );
  const chartDef = useCallback(
    (server: ServerListItem) =>
      createServerPlayersChart(
        `server-players-${server.id}`,
        "auto",
        undefined,
        server.status === "offline" ? OFFLINE_CHART_COLOR : undefined,
      ),
    [],
  );
  const batchTimeseries = useMemo<
    EntityMetricsBatchTimeseries<
      ServerListItem,
      ServerTimeseriesResponse,
      PerServerTimeseriesResponse
    >
  >(
    () => ({
      options: (timeWindow) =>
        toVisibleTimeseriesOptions(
          perServerTimeseriesQueryOptions(
            timeWindow,
            SERVER_CARD_SPARKLINE_MAX_POINTS,
          ),
        ),
      extract: (server, batch) =>
        batch.servers.find((entry) => entry.id === server.id),
    }),
    [],
  );

  return (
    <div className="flex flex-col gap-3">
      <EntityMetricsGrid
        items={servers}
        window={window}
        hasActiveFilter={activeFilter}
        trackedCount={trackedServers}
        headerTrailing={controls}
        getKey={(server) => server.id}
        renderHeader={renderHeader}
        renderFooter={renderFooter}
        chartHeight={SERVER_CARD_CHART_HEIGHT}
        chartVariant="sparkline"
        chartDef={chartDef}
        batchTimeseries={batchTimeseries}
        timeseriesEnabled={(server) => server.id.length > 0}
        section={section ?? defaultSection}
      />
      {footer}
    </div>
  );
}
