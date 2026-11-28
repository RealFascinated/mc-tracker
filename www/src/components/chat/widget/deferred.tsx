import { lazy, Suspense, useState } from "react";
import { MessageCircleIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const TrackerChatWidget = lazy(() =>
  import("@/components/chat/widget/widget").then((mod) => ({
    default: mod.TrackerChatWidget,
  })),
);

/**
 * The chat bundle (markdown rendering, session state) only loads after the
 * user actually opens the chat — never for visitors who don't interact.
 */
export function DeferredChatWidget() {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="fixed right-6 bottom-6 z-50 size-12 rounded-full bg-foreground text-background transition-colors hover:bg-foreground/90 hover:text-background"
            aria-label="Open chat"
            onClick={() => setOpen(true)}
          >
            <MessageCircleIcon className="size-5" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="left">Chat</TooltipContent>
      </Tooltip>
    );
  }

  // Stays mounted after the first open so the chat session survives close.
  return (
    <Suspense fallback={null}>
      <TrackerChatWidget open onClose={() => setOpen(false)} />
    </Suspense>
  );
}
