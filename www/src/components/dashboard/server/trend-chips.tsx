import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "cnfast";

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
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-medium tabular-nums",
        tone === "neutral" && "text-muted-foreground",
        tone === "positive" && "text-status-online",
        tone === "negative" && "text-status-offline",
      )}
    >
      {tone === "neutral" ? null : <Icon className="size-3" aria-hidden />}
      {tone === "positive" ? "+" : ""}
      {formatPercentValue(value, 1)}
    </span>
  );
}

type ServerTrendChipsProps = {
  trend24h?: number | null;
  className?: string;
};

export function ServerTrendChips({
  trend24h,
  className,
}: ServerTrendChipsProps) {
  if (trend24h == null || !Number.isFinite(trend24h)) {
    return null;
  }

  return (
    <div
      className={cn("flex items-center gap-1.5", className)}
      aria-label="Player trend"
    >
      <TrendChip value={trend24h} />
    </div>
  );
}
