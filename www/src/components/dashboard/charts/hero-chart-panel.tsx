import { useState } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { SegmentedToggleGroup } from "@/components/dashboard/controls/segmented-toggle-group";
import {
  AsnPlayersStackedChart,
  TotalPlayersChart,
} from "@/components/dashboard/charts/total-players-chart";
import type { MetricTimeWindow } from "@/lib/metrics/time-window";

type HeroChartPanelProps = {
  hasServers: boolean;
  window: MetricTimeWindow;
  scope?: "servers" | "asns";
};

function HeroLegend({
  series,
}: {
  series: Array<{ label: string; color: string }>;
}) {
  return (
    <ul className="flex items-center gap-3.5 text-xs text-muted-foreground">
      {series.map((entry) => (
        <li key={entry.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2.5 rounded-[3px]"
            style={{ background: entry.color }}
          />
          {entry.label}
        </li>
      ))}
    </ul>
  );
}

export function HeroChartPanel({
  hasServers,
  window,
  scope = "servers",
}: HeroChartPanelProps) {
  const [showAnnotations, setShowAnnotations] = useState(false);
  const [mode, setMode] = useState<"overall" | "servers">("overall");

  const isAsnScope = scope === "asns";

  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight">
            Players online
          </h2>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {isAsnScope
              ? "Per network across all tracked servers"
              : "Total across all tracked servers"}
          </p>
        </div>
        {isAsnScope ? null : (
          <div className="flex flex-wrap items-center gap-3">
            {mode === "overall" ? (
              <HeroLegend
                series={[
                  { label: "Total", color: "var(--chart-1)" },
                  { label: "Java", color: "var(--chart-2)" },
                  { label: "Bedrock", color: "var(--chart-3)" },
                ]}
              />
            ) : null}
            <Label
              htmlFor="global-chart-annotations"
              className="text-xs font-normal text-muted-foreground"
            >
              Annotations
            </Label>
            <Switch
              id="global-chart-annotations"
              size="sm"
              checked={showAnnotations}
              onCheckedChange={setShowAnnotations}
              aria-label="Show annotations"
            />
            <SegmentedToggleGroup
              value={mode}
              options={[
                { value: "overall", label: "Overall" },
                { value: "servers", label: "Servers" },
              ]}
              onValueChange={setMode}
              aria-label="Chart mode"
            />
          </div>
        )}
      </div>
      {isAsnScope ? (
        <AsnPlayersStackedChart window={window} height={320} />
      ) : (
        <TotalPlayersChart
          hasServers={hasServers}
          window={window}
          height={320}
          showAnnotations={showAnnotations}
          mode={mode}
        />
      )}
    </Card>
  );
}
