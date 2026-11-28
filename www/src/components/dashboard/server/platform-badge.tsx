import { Badge } from "@/components/ui/badge";
import { getServerPlatform } from "@/lib/api/platform";
import type { ServerPlatform } from "@/lib/api/platform";
import { cn } from "cnfast";

function ServerPlatformBadge({
  platform,
  className,
}: {
  platform: ServerPlatform;
  className?: string;
}) {
  const config = getServerPlatform(platform);

  return (
    <Badge
      variant="secondary"
      className={cn(
        "h-[1.125rem] rounded-md px-1.5 text-[0.625rem] font-semibold tracking-wide",
        className,
      )}
    >
      {config.label}
    </Badge>
  );
}

export { ServerPlatformBadge };
