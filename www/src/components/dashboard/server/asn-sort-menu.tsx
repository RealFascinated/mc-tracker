import { ArrowDown, ArrowUp, ListFilter } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ASN_SORT_FIELD_OPTIONS,
  DEFAULT_ASN_SORT,
  getAsnSortFieldOption,
} from "@/lib/api/asn-sort";
import type { AsnSort } from "@/lib/api/asn-sort";
import { toggleSortOrder } from "@/lib/api/server-sort";
import { cn } from "cnfast";

type AsnSortMenuProps = {
  value: AsnSort;
  onValueChange: (value: AsnSort) => void;
  className?: string;
};

export function AsnSortMenu({
  value,
  onValueChange,
  className,
}: AsnSortMenuProps) {
  const DirectionIcon = value.order === "asc" ? ArrowUp : ArrowDown;
  const sortActive =
    value.field !== DEFAULT_ASN_SORT.field ||
    value.order !== DEFAULT_ASN_SORT.order;
  const activeCount = Number(sortActive);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn("gap-1.5", className)}
          aria-label={activeCount > 0 ? `Sort, ${activeCount} active` : "Sort"}
        >
          <ListFilter className="size-4 text-muted-foreground" aria-hidden />
          <span>Sort</span>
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
        <DropdownMenuLabel>Sort</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={value.field}
          onValueChange={(field) => {
            const fieldValue = field as AsnSort["field"];
            onValueChange({
              field: fieldValue,
              order: getAsnSortFieldOption(fieldValue).defaultOrder,
            });
          }}
        >
          {ASN_SORT_FIELD_OPTIONS.map((option) => (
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
            onValueChange({ ...value, order: toggleSortOrder(value.order) })
          }
        >
          <DirectionIcon className="size-4 text-muted-foreground" aria-hidden />
          <span>{value.order === "asc" ? "Ascending" : "Descending"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
