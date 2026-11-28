import { SegmentedToggleGroup } from "@/components/dashboard/controls/segmented-toggle-group";
import type { ServerStatus } from "@/lib/api/servers";

export const SERVER_STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All" },
  { value: "online", label: "Online" },
  { value: "offline", label: "Offline" },
] as const;

export type ServerStatusFilter = ServerStatus | "all";

type ServerStatusFilterToggleProps = {
  value: ServerStatusFilter;
  allCount: number;
  onValueChange: (status: ServerStatusFilter) => void;
  className?: string;
};

export function ServerStatusFilterToggle({
  value,
  allCount,
  onValueChange,
  className,
}: ServerStatusFilterToggleProps) {
  return (
    <SegmentedToggleGroup
      value={value}
      options={SERVER_STATUS_FILTER_OPTIONS.map((option) => ({
        ...option,
        count: option.value === "all" ? allCount : undefined,
      }))}
      onValueChange={onValueChange}
      aria-label="Server status"
      className={className}
    />
  );
}
