import { ArrowDown, ArrowUp, ListFilter } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SERVER_PLATFORM_FILTER_OPTIONS } from "@/lib/api/platform";
import type { ServerPlatformFilter } from "@/lib/api/platform";
import {
  DEFAULT_SERVER_SORT,
  getServerSortFieldOption,
  SERVER_SORT_FIELD_OPTIONS,
  toggleSortOrder,
} from "@/lib/api/server-sort";
import type { ServerSort } from "@/lib/api/server-sort";
import { cn } from "cnfast";

type ServerFilterMenuProps = {
  platform: ServerPlatformFilter;
  sort: ServerSort;
  onPlatformChange: (platform: ServerPlatformFilter) => void;
  onSortChange: (sort: ServerSort) => void;
  className?: string;
};

export function ServerFilterMenu({
  platform,
  sort,
  onPlatformChange,
  onSortChange,
  className,
}: ServerFilterMenuProps) {
  const DirectionIcon = sort.order === "asc" ? ArrowUp : ArrowDown;
  const platformActive = platform !== "all";
  const sortActive =
    sort.field !== DEFAULT_SERVER_SORT.field ||
    sort.order !== DEFAULT_SERVER_SORT.order;
  const activeCount = Number(platformActive) + Number(sortActive);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn("gap-1.5", className)}
          aria-label={
            activeCount > 0 ? `Filters, ${activeCount} active` : "Filters"
          }
        >
          <ListFilter className="size-4 text-muted-foreground" aria-hidden />
          <span>Filter</span>
          {activeCount > 0 ? (
            <span
              className="inline-flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold leading-none text-primary-foreground"
              aria-hidden
            >
              {activeCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Platform</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={platform}
          onValueChange={(value) =>
            onPlatformChange(value as ServerPlatformFilter)
          }
        >
          {SERVER_PLATFORM_FILTER_OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator />

        <DropdownMenuLabel>Sort</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={sort.field}
          onValueChange={(value) => {
            const field = value as ServerSort["field"];
            onSortChange({
              field,
              order: getServerSortFieldOption(field).defaultOrder,
            });
          }}
        >
          {SERVER_SORT_FIELD_OPTIONS.map((option) => (
            <DropdownMenuRadioItem key={option.field} value={option.field}>
              <option.icon
                className="size-4 text-muted-foreground"
                aria-hidden
              />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuItem
          onSelect={() =>
            onSortChange({ ...sort, order: toggleSortOrder(sort.order) })
          }
        >
          <DirectionIcon className="size-4 text-muted-foreground" aria-hidden />
          <span>{sort.order === "asc" ? "Ascending" : "Descending"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
