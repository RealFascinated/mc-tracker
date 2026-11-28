import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "cnfast";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatPercentValue } from "@/lib/formatter";

type TrendTone = "positive" | "negative" | "neutral";

function trendTone(value: number): TrendTone {
  if (Math.abs(value) < 0.05) {
    return "neutral";
  }
  return value > 0 ? "positive" : "negative";
}

function TrendChip({ value }: { value?: number | null }) {
  if (value == null || !Number.isFinite(value)) {
    return null;
  }

  const tone = trendTone(value);
  const Icon = tone === "negative" ? ArrowDown : ArrowUp;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex cursor-help items-center gap-0.5 text-xs font-medium tabular-nums",
            tone === "neutral" && "text-muted-foreground",
            tone === "positive" && "text-status-online",
            tone === "negative" && "text-status-offline",
          )}
        >
          {tone === "neutral" ? null : <Icon className="size-3" aria-hidden />}
          {tone === "positive" ? "+" : ""}
          {formatPercentValue(value, 1)}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>
        Player count change over the last 30 days
      </TooltipContent>
    </Tooltip>
  );
}

type ServerTrendChipsProps = {
  trend30d?: number | null;
  className?: string;
};

export function ServerTrendChips({
  trend30d,
  className,
}: ServerTrendChipsProps) {
  if (trend30d == null || !Number.isFinite(trend30d)) {
    return null;
  }

  return (
    <div
      className={cn("flex items-center gap-1.5", className)}
      aria-label="Player trend"
    >
      <TrendChip value={trend30d} />
    </div>
  );
}
