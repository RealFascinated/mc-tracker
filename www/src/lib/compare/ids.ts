import { createParser } from "nuqs";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_COMPARE_SERVERS = 5;
export const MIN_COMPARE_SERVERS = 2;

export const compareIdsParser = createParser<string[]>({
  parse: (value) => {
    const ids = value
      .split(",")
      .map((part) => part.trim())
      .filter((id) => UUID_RE.test(id));
    return ids.length > 0
      ? [...new Set(ids)].slice(0, MAX_COMPARE_SERVERS)
      : null;
  },
  serialize: (ids) => ids.slice(0, MAX_COMPARE_SERVERS).join(","),
  eq: (a, b) => a.length === b.length && a.every((id, i) => id === b[i]),
}).withDefault([]);
