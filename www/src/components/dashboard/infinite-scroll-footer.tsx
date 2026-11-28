import { useEffect, useRef } from "react";
import { useIntersectionVisible } from "@/hooks/use-intersection-visible";

type InfiniteScrollFooterProps = {
  shown: number;
  total: number;
  onLoadMore: () => void;
};

/**
 * Invisible sentinel that calls `onLoadMore` when it scrolls near the
 * viewport. Re-fires after each page while it stays visible, so short pages
 * keep filling until the sentinel is pushed off-screen.
 */
export function InfiniteScrollFooter({
  shown,
  total,
  onLoadMore,
}: InfiniteScrollFooterProps) {
  const { ref, isIntersecting } = useIntersectionVisible({
    rootMargin: "600px 0px",
  });
  const hasMore = shown < total;
  const onLoadMoreRef = useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  useEffect(() => {
    if (isIntersecting && hasMore) {
      onLoadMoreRef.current();
    }
  }, [isIntersecting, hasMore, shown]);

  if (total === 0) {
    return null;
  }

  return <div ref={ref} aria-hidden className="h-px" />;
}
