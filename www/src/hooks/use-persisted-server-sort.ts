import { useQueryStates } from "nuqs";
import { useCallback } from "react";

import {
  DEFAULT_SERVER_SORT,
  parseStoredServerSort,
  resolveServerSort,
  SERVER_SORT_STORAGE_KEY,
  serverSortParsers,
  serverSortToSearchParams,
} from "@/lib/api/server-sort";
import type { ServerSort } from "@/lib/api/server-sort";
import {
  localStorageJsonOptions,
  useLocalStorage,
} from "@/hooks/use-local-storage";

export function usePersistedServerSort() {
  const [storedSort, setStoredSort] = useLocalStorage(SERVER_SORT_STORAGE_KEY, {
    defaultValue: DEFAULT_SERVER_SORT,
    ...localStorageJsonOptions(parseStoredServerSort),
  });
  const [urlSort, setUrlSort] = useQueryStates(serverSortParsers, {
    history: "replace",
    scroll: false,
  });

  const hasUrlSort = urlSort.sort !== null || urlSort.order !== null;
  const serverSort = hasUrlSort ? resolveServerSort(urlSort) : storedSort;

  const setServerSort = useCallback(
    (sort: ServerSort) => {
      setStoredSort(sort);
      void setUrlSort(serverSortToSearchParams(sort));
    },
    [setStoredSort, setUrlSort],
  );

  return { serverSort, setServerSort };
}
