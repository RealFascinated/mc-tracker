import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { EntityCardStats } from "@/components/dashboard/grids/entity-metrics-grid";
import { useMetricTimeWindowLinkSearch } from "@/hooks/metrics/use-metric-time-window-link-search";
import { ServerFavicon } from "@/components/dashboard/server/favicon";
import type { ServerListItem } from "@/lib/api/servers";
import { ServerHostCopy } from "@/components/dashboard/server/host-copy";
import { ServerPlatformBadge } from "@/components/dashboard/server/platform-badge";
import { ServerStatusBadge } from "@/components/dashboard/server/status-badge";
import { ServerTrendChips } from "@/components/dashboard/server/trend-chips";
import { asnDetailSearch, asnLabelOptional } from "@/lib/api/asns";
import { formatPlayers } from "@/lib/formatter";

type ServerIdentityHeaderProps = {
  server: ServerListItem;
  linkToDetail?: boolean;
  layout?: "card" | "page";
  trailing?: ReactNode;
};

export function ServerIdentityHeader({
  server,
  linkToDetail = false,
  layout = "card",
  trailing,
}: ServerIdentityHeaderProps) {
  const timeWindowSearch = useMetricTimeWindowLinkSearch();
  const asnName = asnLabelOptional(server);
  const offline = server.status === "offline";
  const playersOnline = offline ? 0 : server.playersOnline;

  const nameContent =
    layout === "page" ? (
      <h1 className="entity-metrics-name">{server.name}</h1>
    ) : (
      <div className="entity-metrics-name">{server.name}</div>
    );

  const linkedNameContent = (
    <Link
      to="/servers/$serverId"
      params={{ serverId: server.id }}
      search={timeWindowSearch}
      className="link-underline-animate link-underline-animate--primary entity-metrics-name min-w-0 transition-colors hover:text-primary dark:hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:focus-visible:ring-primary"
    >
      {server.name}
    </Link>
  );

  if (layout === "page") {
    return (
      <div className="server-detail-header">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="flex min-w-0 flex-1 basis-80 items-start gap-3.5">
            <ServerFavicon
              name={server.name}
              favicon={server.favicon}
              className="size-10 rounded-lg"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-foreground">
                  {server.name}
                </h1>
                <ServerPlatformBadge platform={server.type} />
                <ServerStatusBadge status={server.status} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                <ServerHostCopy
                  host={server.host}
                  port={server.port}
                  showIcon
                  className="font-mono text-xs"
                />
                {asnName ? (
                  <>
                    <span
                      aria-hidden
                      className="text-muted-foreground/60 max-sm:hidden"
                    >
                      ·
                    </span>
                    {server.asn ? (
                      <Link
                        to="/asns/$asn"
                        params={{ asn: server.asn }}
                        search={asnDetailSearch(
                          server.asnOrg,
                          timeWindowSearch,
                        )}
                        className="hover:text-foreground"
                        title={asnName}
                      >
                        {asnName}
                      </Link>
                    ) : (
                      <span>{asnName}</span>
                    )}
                  </>
                ) : null}
              </div>
            </div>
          </div>
          {trailing ? <div className="shrink-0">{trailing}</div> : null}
        </div>

        <EntityCardStats
          playersOnline={server.playersOnline}
          peaks={server.peaks}
        />
      </div>
    );
  }

  return (
    <div className="group/server-card flex flex-col gap-3 px-3.5 pt-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <ServerFavicon
          name={server.name}
          favicon={server.favicon}
          size="md"
          className="size-[34px] rounded-lg"
        />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            {linkToDetail ? linkedNameContent : nameContent}
          </div>
          <div className="min-w-0">
            <ServerHostCopy
              host={server.host}
              port={server.port}
              className="block max-w-full truncate font-mono text-[11px] text-muted-foreground"
            />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5 text-muted-foreground">
          <ServerStatusBadge status={server.status} />
          {trailing ? (
            <div className="flex items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover/server-card:opacity-100">
              {trailing}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex min-w-0 items-baseline gap-1.5">
        <span className="font-mono text-[26px] leading-none font-semibold tracking-tight tabular-nums">
          {formatPlayers(playersOnline)}
        </span>
        <ServerTrendChips trend24h={server.trend24h} className="ml-auto" />
      </div>
    </div>
  );
}
