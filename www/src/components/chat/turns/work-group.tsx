import { useEffect, useState } from "react";
import { ChevronRightIcon } from "lucide-react";

import { Collapsible } from "@/components/ui/collapsible/root";
import { CollapsibleContent } from "@/components/ui/collapsible/content";
import { CollapsibleTrigger } from "@/components/ui/collapsible/trigger";
import { MessageScrollerItem } from "@/components/ui/message-scroller";
import { cn } from "cnfast";

import { ChatMarkdown } from "@/components/chat/lib/markdown";
import { ChatThinkingBlock } from "@/components/chat/panel/thinking-block";
import { ThinkingIndicator } from "@/components/chat/panel/thinking-indicator";
import { ChatToolCallRow } from "@/components/chat/turns/tool-call-row";
import type { ChatPart } from "@/components/chat/lib/types";

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
}

export function ChatWorkGroup({
  parts,
  messageId,
  working,
  startedAt,
  durationMs,
}: {
  parts: ChatPart[];
  messageId: string;
  working: boolean;
  startedAt?: number;
  durationMs?: number;
}) {
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const open = manualOpen ?? working;

  useEffect(() => {
    if (!working || startedAt === undefined) {
      return;
    }
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [working, startedAt]);

  const elapsed = working
    ? startedAt !== undefined
      ? now - startedAt
      : undefined
    : durationMs;
  const label = working
    ? elapsed !== undefined
      ? `Working for ${formatElapsed(elapsed)}`
      : "Working"
    : elapsed !== undefined
      ? `Worked for ${formatElapsed(elapsed)}`
      : "Worked";

  const lastPart = parts.at(-1);

  return (
    <MessageScrollerItem messageId={`${messageId}:work`}>
      <div className="flex w-full min-w-0 justify-start">
        <Collapsible
          open={open}
          onOpenChange={setManualOpen}
          className="w-full max-w-[88%] min-w-0"
        >
          <CollapsibleTrigger
            className={cn(
              "text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs",
              working && "shimmer",
            )}
          >
            {label}
            <ChevronRightIcon
              className={cn(
                "size-3.5 shrink-0 transition-transform",
                open && "rotate-90",
              )}
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-1.5 ml-1.5 flex flex-col gap-1.5 border-l border-border pl-3">
              {parts.map((part) => {
                switch (part.kind) {
                  case "reasoning":
                    return (
                      <ChatThinkingBlock
                        key={part.id}
                        part={part}
                        defaultExpanded={part.streaming === true}
                      />
                    );
                  case "tool":
                    return <ChatToolCallRow key={part.id} part={part} />;
                  case "text":
                    return (
                      <div
                        key={part.id}
                        className="text-muted-foreground text-xs"
                      >
                        <ChatMarkdown content={part.content} />
                      </div>
                    );
                }
              })}
              {working && lastPart?.kind === "tool" ? (
                <ThinkingIndicator />
              ) : null}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </MessageScrollerItem>
  );
}
