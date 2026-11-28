import { Badge } from "@/components/ui/badge";
import type { ServerStatus } from "@/lib/api/servers";
import { cn } from "cnfast";

/**
 * Offline-only status badge. Online servers carry no badge: the card's live
 * numbers are the signal, matching the Signal mockup.
 */
export function ServerOfflineBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 rounded-full border-status-offline/35 bg-status-offline/13 px-2 py-0.5 text-[11px] font-medium text-status-offline",
        className,
      )}
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full border-[1.5px] border-current bg-transparent"
      />
      Offline
    </Badge>
  );
}

export function ServerStatusBadge({
  status,
  className,
}: {
  status: ServerStatus;
  className?: string;
}) {
  if (status !== "offline") {
    return null;
  }

  return <ServerOfflineBadge className={className} />;
}
