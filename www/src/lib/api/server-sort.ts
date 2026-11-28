import { parseAsStringLiteral } from "nuqs";
import { ArrowDown, ArrowUp, Type, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const SERVER_SORT_STORAGE_KEY = "mc-tracker-server-sort";

export type ServerSortField = "players" | "name";

export type SortOrder = "asc" | "desc";

export type ServerSort = {
  field: ServerSortField;
  order: SortOrder;
};

export const DEFAULT_SERVER_SORT: ServerSort = {
  field: "players",
  order: "desc",
};

export const SERVER_SORT_FIELD_OPTIONS: Array<{
  field: ServerSortField;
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
    field: "name",
    label: "Name",
    defaultOrder: "asc",
    icon: Type,
    directionIcons: { asc: ArrowUp, desc: ArrowDown },
  },
];

export function getServerSortFieldOption(field: ServerSortField) {
  return (
    SERVER_SORT_FIELD_OPTIONS.find((option) => option.field === field) ??
    SERVER_SORT_FIELD_OPTIONS[0]
  );
}

export function toggleSortOrder(order: SortOrder): SortOrder {
  return order === "asc" ? "desc" : "asc";
}

export function parseStoredServerSort(raw: unknown): ServerSort | null {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }

  const value = raw as { field?: unknown; order?: unknown };
  if (
    (value.field === "players" || value.field === "name") &&
    (value.order === "asc" || value.order === "desc")
  ) {
    return { field: value.field, order: value.order };
  }

  return null;
}

export const sortOrderParser = parseAsStringLiteral(["asc", "desc"]);

// No defaults: the default order depends on the field (see resolveServerSort),
// so absent params mean "use the field's default" and stay out of the URL.
export const serverSortParsers = {
  sort: parseAsStringLiteral(["players", "name"]),
  order: sortOrderParser,
};

export function resolveServerSort(search: {
  sort?: ServerSortField | null;
  order?: SortOrder | null;
}): ServerSort {
  const field = search.sort ?? DEFAULT_SERVER_SORT.field;
  const order = search.order ?? getServerSortFieldOption(field).defaultOrder;
  return { field, order };
}

export function serverSortToSearchParams(sort: ServerSort): {
  sort: ServerSortField | null;
  order: SortOrder | null;
} {
  return {
    sort: sort.field === DEFAULT_SERVER_SORT.field ? null : sort.field,
    order:
      sort.order === getServerSortFieldOption(sort.field).defaultOrder
        ? null
        : sort.order,
  };
}

export function sortServersBy<
  T extends { id: string; name: string; playersOnline: number | null },
>(servers: T[], sort: ServerSort): T[] {
  const sorted = [...servers];
  if (sort.field === "name") {
    sorted.sort((left, right) => {
      const cmp =
        left.name.localeCompare(right.name, undefined, {
          sensitivity: "base",
        }) || left.id.localeCompare(right.id);
      return sort.order === "asc" ? cmp : -cmp;
    });
    return sorted;
  }

  sorted.sort((left, right) => {
    const leftPlayers = left.playersOnline ?? -1;
    const rightPlayers = right.playersOnline ?? -1;
    return sort.order === "asc"
      ? leftPlayers - rightPlayers
      : rightPlayers - leftPlayers;
  });
  return sorted;
}
