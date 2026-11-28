import { CircleCheckIcon, WrenchIcon } from "lucide-react";

import { toolStatusLabel } from "@/components/chat/lib/utils";
import type { ChatToolPart } from "@/components/chat/lib/types";

export function ChatToolCallRow({ part }: { part: ChatToolPart }) {
  const running = part.status === "running";

  return (
    <div className="flex w-full min-w-0 justify-start">
      <div className="text-muted-foreground inline-flex max-w-full min-w-0 items-center gap-1.5 text-xs">
        {running ? (
          <WrenchIcon className="size-3.5 shrink-0 animate-pulse stroke-[1.75]" />
        ) : (
          <CircleCheckIcon className="size-3.5 shrink-0 stroke-[1.75]" />
        )}
        {toolStatusLabel(part.name)}
      </div>
    </div>
  );
}
