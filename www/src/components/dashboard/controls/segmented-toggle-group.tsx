import type { LucideIcon } from "lucide-react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "cnfast";

export type SegmentedToggleOption<T extends string> = {
  value: T;
  label: string;
  /** Optional count rendered beside the label, e.g. "All 42". */
  count?: number;
  icon?: LucideIcon;
  activeIcon?: LucideIcon;
  ariaLabel?: string;
};

export const segmentedToggleTrackClassName =
  "w-fit max-w-full rounded-md bg-muted p-0.5";

export function segmentedToggleItemClassName(selected: boolean): string {
  return cn(
    "h-7 min-w-7 gap-1 rounded-sm px-2.5 text-xs font-medium text-muted-foreground tabular-nums transition-colors hover:bg-transparent hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm",
    selected && "font-semibold",
  );
}

type SegmentedToggleGroupProps<T extends string> = {
  value: T;
  options: ReadonlyArray<SegmentedToggleOption<T>>;
  onValueChange: (value: T) => void;
  "aria-label": string;
  className?: string;
};

/**
 * Segmented control built on the shadcn ToggleGroup, matching the Signal
 * mockup's muted track with a raised selected item.
 */
export function SegmentedToggleGroup<T extends string>({
  value,
  options,
  onValueChange,
  "aria-label": ariaLabel,
  className,
}: SegmentedToggleGroupProps<T>) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(next) => {
        if (next) {
          onValueChange(next as T);
        }
      }}
      aria-label={ariaLabel}
      className={cn(segmentedToggleTrackClassName, className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const Icon =
          selected && option.activeIcon ? option.activeIcon : option.icon;

        return (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            aria-label={option.ariaLabel ?? option.label}
            className={segmentedToggleItemClassName(selected)}
          >
            {Icon ? <Icon className="size-3.5 shrink-0" aria-hidden /> : null}
            <span>{option.label}</span>
            {option.count != null ? (
              <span className="font-mono text-[11px] text-muted-foreground">
                {option.count}
              </span>
            ) : null}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
