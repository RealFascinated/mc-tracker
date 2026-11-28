import { parseAsStringLiteral } from "nuqs";
import { ArrowDown, ArrowUp, Landmark, Server, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { sortOrderParser } from "@/lib/api/server-sort";
import type { SortOrder } from "@/lib/api/server-sort";

export type AsnSortField = "players" | "servers" | "name";

export type AsnSort = {
  field: AsnSortField;
  order: SortOrder;
};

export const DEFAULT_ASN_SORT: AsnSort = {
  field: "players",
  order: "desc",
};

export const ASN_SORT_FIELD_OPTIONS: Array<{
  field: AsnSortField;
  label: string;
  defaultOrder: SortOrder;
  icon: LucideIcon;
  directionIcons: { asc: LucideIcon; desc: LucideIcon };
}> = [
  {
    field: "players",
    label: "Players",
    defaultOrder: "desc",
    icon: Users,
    directionIcons: { asc: ArrowUp, desc: ArrowDown },
  },
  {
    field: "servers",
    label: "Servers",
    defaultOrder: "desc",
    icon: Server,
    directionIcons: { asc: ArrowUp, desc: ArrowDown },
  },
  {
    field: "name",
    label: "Name",
    defaultOrder: "asc",
    icon: Landmark,
    directionIcons: { asc: ArrowUp, desc: ArrowDown },
  },
];

export function getAsnSortFieldOption(
  field: AsnSortField,
): (typeof ASN_SORT_FIELD_OPTIONS)[number] {
  return (
    ASN_SORT_FIELD_OPTIONS.find((option) => option.field === field) ??
    ASN_SORT_FIELD_OPTIONS[0]
  );
}

export const asnSortParsers = {
  sort: parseAsStringLiteral(["players", "servers", "name"]),
  order: sortOrderParser,
};

export function resolveAsnSort(search: {
  sort?: AsnSortField | null;
  order?: SortOrder | null;
}): AsnSort {
  const field = search.sort ?? DEFAULT_ASN_SORT.field;
  const order = search.order ?? getAsnSortFieldOption(field).defaultOrder;
  return { field, order };
}

export function asnSortToSearchParams(sort: AsnSort): {
  sort: AsnSortField | null;
  order: SortOrder | null;
} {
  return {
    sort: sort.field === DEFAULT_ASN_SORT.field ? null : sort.field,
    order:
      sort.order === getAsnSortFieldOption(sort.field).defaultOrder
        ? null
        : sort.order,
  };
}
