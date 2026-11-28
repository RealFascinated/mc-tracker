import { CalendarDays, Server, TrendingUp, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import type { ServersSummary } from "@/lib/api/servers";
import { formatPlayers } from "@/lib/formatter";

const peakTimestampFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatPeakTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return peakTimestampFormatter.format(date);
}

type StatCardProps = {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
};

function StatCard({ label, value, detail, icon: Icon }: StatCardProps) {
  return (
    <Card className="gap-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[12.5px] text-muted-foreground">{label}</span>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <div className="text-[28px] leading-none font-semibold tracking-tight tabular-nums">
        {value}
      </div>
      <div className="text-xs text-muted-foreground">{detail}</div>
    </Card>
  );
}

type DashboardStatCardsProps = {
  summary: ServersSummary;
  onlineServers: number;
};

export function DashboardStatCards({
  summary,
  onlineServers,
}: DashboardStatCardsProps) {
  const monthPeak = summary.peaks.playersMonth;

  return (
    <section
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      aria-label="Network overview"
    >
      <StatCard
        label="Players online"
        value={formatPlayers(summary.totalPlayers)}
        detail={`Java ${formatPlayers(summary.playersPc)} · Bedrock ${formatPlayers(summary.playersPe)}`}
        icon={Users}
      />
      <StatCard
        label="Servers online"
        value={formatPlayers(onlineServers)}
        detail={`of ${formatPlayers(summary.trackedServers)}`}
        icon={Server}
      />
      <StatCard
        label="Peak 24h"
        value={formatPlayers(summary.peaks.players24h)}
        detail="last 24 hours"
        icon={TrendingUp}
      />
      <StatCard
        label="Peak this month"
        value={formatPlayers(monthPeak?.value ?? null)}
        detail={
          monthPeak ? formatPeakTimestamp(monthPeak.timestamp) : "No peak yet"
        }
        icon={CalendarDays}
      />
    </section>
  );
}
