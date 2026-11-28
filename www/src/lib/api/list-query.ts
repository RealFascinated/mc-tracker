export const LIST_PAGE_SIZE = 24;

/** Next offset for offset-paged lists, or undefined once everything is loaded. */
export function nextOffset(loaded: number, total: number): number | undefined {
  return loaded < total ? loaded : undefined;
}
