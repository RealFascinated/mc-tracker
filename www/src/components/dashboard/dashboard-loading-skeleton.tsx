import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const STAT_COUNT = 4;
const CARD_COUNT = 6;

function StatRowSkeleton() {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: STAT_COUNT }, (_, index) => (
        <Card key={index} className="gap-2 p-4">
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="size-4 shrink-0" />
          </div>
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3 w-28" />
        </Card>
      ))}
    </section>
  );
}

function HeroChartSkeleton() {
  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-48" />
        </div>
        <Skeleton className="h-7 w-40" />
      </div>
      <Skeleton className="h-[320px] w-full" />
    </Card>
  );
}

function CardSkeleton() {
  return (
    <Card className="entity-metrics-card h-full gap-0 py-0">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <Skeleton className="size-8 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-44" />
          </div>
          <Skeleton className="h-5 w-16 shrink-0" />
        </div>
        <Skeleton className="h-7 w-20" />
      </div>
      <Skeleton className="h-[88px] w-full rounded-none" />
      <div className="grid grid-cols-3 gap-2 border-t border-border p-4">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    </Card>
  );
}

function GridSkeleton({ cardCount = CARD_COUNT }: { cardCount?: number }) {
  return (
    <section className="entity-metrics-section">
      <div className="entity-metrics-section-header">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-3 w-56" />
        </div>
        <Skeleton className="h-8 w-64 shrink-0" />
      </div>
      <div className="entity-metrics-grid">
        {Array.from({ length: cardCount }, (_, index) => (
          <CardSkeleton key={index} />
        ))}
      </div>
    </section>
  );
}

function DashboardLoadingSkeleton() {
  return (
    <main className="dashboard-shell" aria-busy="true">
      <span className="sr-only">Loading dashboard</span>
      <StatRowSkeleton />
      <HeroChartSkeleton />
      <GridSkeleton />
    </main>
  );
}

export {
  DashboardLoadingSkeleton,
  StatRowSkeleton,
  HeroChartSkeleton,
  GridSkeleton,
};
