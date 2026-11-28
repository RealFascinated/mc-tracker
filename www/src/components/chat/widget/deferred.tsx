import { lazy, Suspense, useState } from "react";
import { MessageCircleIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "cnfast";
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
  // Mount the widget on first open and keep it mounted, so the chat session
  // survives close and the close transition can play.
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            aria-label="Open chat"
            aria-hidden={open}
            tabIndex={open ? -1 : undefined}
            className={cn(
              "fixed right-6 bottom-6 z-50 size-12 rounded-full bg-foreground text-background transition-[background-color,opacity,scale,rotate] hover:bg-foreground/90 hover:text-background",
              open
                ? "pointer-events-none scale-50 -rotate-45 opacity-0 duration-150 ease-in"
                : "scale-100 rotate-0 opacity-100 delay-75 duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
            )}
            onClick={() => {
              setLoaded(true);
              setOpen(true);
            }}
          >
            <MessageCircleIcon className="size-5" aria-hidden />
          </Button>
        </TooltipTrigger>
        {open ? null : <TooltipContent side="left">Chat</TooltipContent>}
      </Tooltip>

      {loaded ? (
        <Suspense fallback={null}>
          <TrackerChatWidget open={open} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}
