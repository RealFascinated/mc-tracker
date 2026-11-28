import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ChatTokenUsage } from "@/lib/api/chat";
import { cn } from "cnfast";

import { formatCompactNumber } from "@/lib/formatter";

type Tier = "ok" | "warn" | "hot";

const tierText: Record<Tier, string> = {
  ok: "text-muted-foreground",
  warn: "text-status-degraded",
  hot: "text-destructive",
};

type Category = { key: string; label: string; color: string; tokens: number };

function contextStats(usage: ChatTokenUsage) {
  const max = Math.max(usage.contextMax, 1);
  const ratio = Math.min(usage.promptTokens / max, 1);
  const tier: Tier = ratio >= 0.85 ? "hot" : ratio >= 0.6 ? "warn" : "ok";
  return { max, ratio, pct: Math.round(ratio * 100), tier };
}

function categories(usage: ChatTokenUsage): Category[] {
  const b = usage.breakdown;
  if (!b) {
    return [
      {
        key: "used",
        label: "Used",
        color: "bg-foreground/70",
        tokens: usage.promptTokens,
      },
    ];
  }
  return [
    {
      key: "system",
      label: "System prompt",
      color: "bg-chart-1",
      tokens: b.system,
    },
    { key: "tools", label: "Tools", color: "bg-chart-2", tokens: b.tools },
    {
      key: "summary",
      label: "Summary",
      color: "bg-chart-3",
      tokens: b.summary,
    },
    {
      key: "messages",
      label: "Messages",
      color: "bg-chart-4",
      tokens: b.messages,
    },
    {
      key: "toolResults",
      label: "Tool results",
      color: "bg-chart-5",
      tokens: b.toolResults,
    },
  ];
}

function LegendRow({
  color,
  label,
  tokens,
  max,
}: {
  color: string;
  label: string;
  tokens: number;
  max: number;
}) {
  return (
    <li className="flex items-center gap-2">
      <span className={cn("size-2 shrink-0 rounded-sm", color)} />
      <span className="text-popover-foreground">{label}</span>
      <span className="ml-auto tabular-nums text-popover-foreground">
        {formatCompactNumber(tokens)}
      </span>
      <span className="w-9 text-right tabular-nums text-muted-foreground">
        {Math.round((tokens / max) * 100)}%
      </span>
    </li>
  );
}

function ContextUsageTooltip({ usage }: { usage: ChatTokenUsage }) {
  const { max, pct } = contextStats(usage);
  const cats = categories(usage);
  const free = Math.max(usage.contextMax - usage.promptTokens, 0);
  const compactAt = usage.compactAt;
  // Summary and tool results only get a legend row when non-zero.
  const rows = usage.breakdown
    ? cats.filter(
        (c) => (c.key !== "summary" && c.key !== "toolResults") || c.tokens > 0,
      )
    : cats;

  return (
    <div className="w-72 text-xs">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium text-popover-foreground">Context</span>
        <span className="tabular-nums text-muted-foreground">
          {formatCompactNumber(usage.promptTokens)} /{" "}
          {formatCompactNumber(usage.contextMax)} · {pct}%
        </span>
      </div>

      <div
        role="meter"
        aria-label="Context window usage"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="relative mt-2.5 flex h-2 gap-px overflow-hidden rounded-full bg-foreground/10"
      >
        {cats
          .filter((c) => c.tokens > 0)
          .map((c) => (
            <div
              key={c.key}
              className={cn("h-full", c.color)}
              style={{ width: `${(c.tokens / max) * 100}%` }}
            />
          ))}
      </div>
      {compactAt !== undefined ? (
        <div className="relative h-0">
          <div
            className="absolute -top-2.5 h-3 w-px bg-foreground/60"
            style={{ left: `${Math.min(compactAt / max, 1) * 100}%` }}
          />
        </div>
      ) : null}

      <ul className="mt-3 grid gap-1.5">
        {rows.map((c) => (
          <LegendRow
            key={c.key}
            color={c.color}
            label={c.label}
            tokens={c.tokens}
            max={max}
          />
        ))}
        <LegendRow
          color="bg-foreground/10"
          label="Free space"
          tokens={free}
          max={max}
        />
      </ul>

    </div>
  );
}

export function ContextUsage({
  usage,
  tooltipSide = "bottom",
}: {
  usage: ChatTokenUsage;
  tooltipSide?: "top" | "bottom";
}) {
  const { ratio, pct, tier } = contextStats(usage);
  const size = 16;
  const stroke = 2;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            "h-7 gap-1.5 px-2 text-xs font-normal tabular-nums",
            tierText[tier],
          )}
          aria-label={`Context ${pct}% used`}
        >
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="size-4 -rotate-90"
            aria-hidden
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={stroke}
              className="opacity-25"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - ratio)}
              className="transition-[stroke-dashoffset] duration-500"
            />
          </svg>
          {pct}%
        </Button>
      </TooltipTrigger>
      <TooltipContent
        side={tooltipSide}
        sideOffset={6}
        className="max-w-none flex-col items-stretch gap-0 px-4 py-3.5"
      >
        <ContextUsageTooltip usage={usage} />
      </TooltipContent>
    </Tooltip>
  );
}
