import {
  segmentedToggleItemClassName,
  segmentedToggleTrackClassName,
} from "@/components/dashboard/controls/segmented-toggle-group";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  getServerSortFieldOption,
  SERVER_SORT_FIELD_OPTIONS,
  toggleSortOrder,
} from "@/lib/api/server-sort";
import type { ServerSort, ServerSortField } from "@/lib/api/server-sort";
import { cn } from "cnfast";

type ServerSortToggleProps = {
  value: ServerSort;
  onValueChange: (value: ServerSort) => void;
  className?: string;
};

export function ServerSortToggle({
  value,
  onValueChange,
  className,
}: ServerSortToggleProps) {
  function handleFieldClick(field: ServerSortField) {
    if (field === value.field) {
      onValueChange({ field, order: toggleSortOrder(value.order) });
      return;
    }

    onValueChange({
      field,
      order: getServerSortFieldOption(field).defaultOrder,
    });
  }

  return (
    <ToggleGroup
      type="single"
      value={value.field}
      onValueChange={(next) => {
        if (!next) {
          onValueChange({
            field: value.field,
            order: toggleSortOrder(value.order),
          });
          return;
        }
        handleFieldClick(next as ServerSortField);
      }}
      aria-label="Sort servers"
      className={cn(segmentedToggleTrackClassName, className)}
    >
      {SERVER_SORT_FIELD_OPTIONS.map((option) => {
        const active = value.field === option.field;
        const Icon = active ? option.directionIcons[value.order] : option.icon;

        return (
          <ToggleGroupItem
            key={option.field}
            value={option.field}
            aria-label={
              active
                ? `${option.label}, ${value.order === "asc" ? "ascending" : "descending"}`
                : option.label
            }
            className={segmentedToggleItemClassName(active)}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden />
            <span>{option.label}</span>
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
