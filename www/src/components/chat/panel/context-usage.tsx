import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ChatTokenUsage } from "@/lib/api/chat";
import { cn } from "cnfast";

import { formatCompactNumber, formatLocaleInteger } from "@/lib/formatter";

type Tier = "ok" | "warn" | "hot";

const tierText: Record<Tier, string> = {
  ok: "text-muted-foreground",
  warn: "text-status-degraded",
  hot: "text-destructive",
};

const tierBar: Record<Tier, string> = {
  ok: "bg-foreground/70",
  warn: "bg-status-degraded",
  hot: "bg-destructive",
};

function contextStats(usage: ChatTokenUsage) {
  const max = Math.max(usage.contextMax, 1);
  const ratio = Math.min(usage.promptTokens / max, 1);
  const tier: Tier = ratio >= 0.85 ? "hot" : ratio >= 0.6 ? "warn" : "ok";
  return { ratio, pct: Math.round(ratio * 100), tier };
}

function TokenRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-popover-foreground tabular-nums">
        {formatLocaleInteger(value)}
      </dd>
    </div>
  );
}

function ContextUsageTooltip({ usage }: { usage: ChatTokenUsage }) {
  const { ratio, pct, tier } = contextStats(usage);
  const cached = Math.min(usage.cachedTokens ?? 0, usage.promptTokens);
  const remaining = Math.max(usage.contextMax - usage.promptTokens, 0);
  const reasoning = usage.reasoningTokens ?? 0;
  const output = Math.max(usage.completionTokens - reasoning, 0);

  return (
    <div className="w-56 text-xs">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium text-popover-foreground">Context</span>
        <span className={cn("tabular-nums", tierText[tier])}>{pct}%</span>
      </div>

      <div
        role="meter"
        aria-label="Context window usage"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-2 h-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn("h-full rounded-full", tierBar[tier])}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>

      <div className="mt-1.5 flex justify-between gap-3 text-[11px] tabular-nums text-muted-foreground">
        <span>
          {formatCompactNumber(usage.promptTokens)} /{" "}
          {formatCompactNumber(usage.contextMax)}
        </span>
        <span>{formatCompactNumber(remaining)} left</span>
      </div>

      <dl className="mt-3 grid gap-1.5 border-t border-border pt-3 leading-tight">
        <TokenRow label="Input" value={usage.promptTokens} />
        {cached > 0 ? <TokenRow label="Cached" value={cached} /> : null}
        <TokenRow label="Output" value={output} />
        {reasoning > 0 ? <TokenRow label="Reasoning" value={reasoning} /> : null}
        <TokenRow label="Session total" value={usage.sessionTotalTokens} />
      </dl>

      {tier === "hot" ? (
        <p className="mt-3 text-[11px] leading-snug text-destructive">
          Nearly full. Start a new chat for best results.
        </p>
      ) : null}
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
