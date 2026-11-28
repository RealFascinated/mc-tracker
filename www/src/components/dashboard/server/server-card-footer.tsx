import { ServerPlatformBadge } from "@/components/dashboard/server/platform-badge";
import { StatValueTooltip } from "@/components/dashboard/stats/stat-value-tooltip";
import type { ServerListItem } from "@/lib/api/servers";
import { formatPlayers, peakTimestampTooltip } from "@/lib/formatter";

const statLabelClassName = "mb-0.5 text-xs text-muted-foreground";
const statValueClassName =
  "font-mono text-[13px] font-medium tabular-nums text-foreground";

export function ServerCardFooter({ server }: { server: ServerListItem }) {
  return (
    <div className="grid grid-cols-3 gap-2 border-t border-border px-3.5 pt-2.5 pb-3">
      <div className="min-w-0">
        <div className={statLabelClassName}>Peak 24h</div>
        <div className={statValueClassName}>
          {formatPlayers(server.peaks.players24h)}
        </div>
      </div>
      <div className="min-w-0">
        <div className={statLabelClassName}>All-time</div>
        <StatValueTooltip
          value={formatPlayers(server.peaks.allTime?.players ?? null)}
          tooltip={peakTimestampTooltip(server.peaks.allTime?.timestamp)}
          className={statValueClassName}
        />
      </div>
      <div className="min-w-0">
        <div className={statLabelClassName}>Platform</div>
        <div>
          <ServerPlatformBadge platform={server.type} />
        </div>
      </div>
    </div>
  );
}
