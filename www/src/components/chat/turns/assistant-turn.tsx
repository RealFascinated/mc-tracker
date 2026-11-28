import { MessageScrollerItem } from "@/components/ui/message-scroller";

import { ChatMarkdown } from "@/components/chat/lib/markdown";
import { visibleAssistantParts } from "@/components/chat/lib/part-utils";
import { ThinkingIndicator } from "@/components/chat/panel/thinking-indicator";
import { ChatWorkGroup } from "@/components/chat/turns/work-group";
import { STREAMING_ID } from "@/components/chat/lib/types";
import type {
  ChatMessage,
  ChatDisplayPrefs,
  ChatPart,
} from "@/components/chat/lib/types";

export function ChatAssistantTurn({
  message,
  isStreaming,
  displayPrefs,
}: {
  message: ChatMessage;
  isStreaming: boolean;
  displayPrefs: ChatDisplayPrefs;
}) {
  const allParts = message.parts ?? [];
  const parts = visibleAssistantParts(allParts, displayPrefs);
  const isStreamingTurn = message.id === STREAMING_ID && isStreaming;

  if (parts.length === 0) {
    if (isStreamingTurn) {
      return (
        <MessageScrollerItem messageId={message.id} scrollAnchor>
          <div className="flex w-full min-w-0 justify-start">
            <ThinkingIndicator />
          </div>
        </MessageScrollerItem>
      );
    }

    return (
      <MessageScrollerItem messageId={message.id} scrollAnchor>
        <div className="flex w-full min-w-0 justify-start">
          <div className="max-w-[88%] rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
            {message.content.trim().length > 0 ? (
              <ChatMarkdown content={message.content} />
            ) : (
              <p className="text-muted-foreground text-xs italic">
                No response generated.
              </p>
            )}
          </div>
        </div>
      </MessageScrollerItem>
    );
  }

  let lastNonTextIndex = -1;
  parts.forEach((part, index) => {
    if (part.kind !== "text") {
      lastNonTextIndex = index;
    }
  });
  const finalParts = (
    lastNonTextIndex === -1 ? parts : parts.slice(lastNonTextIndex + 1)
  ).filter((part): part is Extract<ChatPart, { kind: "text" }> => {
    return part.kind === "text";
  });
  const workParts =
    lastNonTextIndex === -1 ? [] : parts.slice(0, lastNonTextIndex + 1);
  const working = isStreamingTurn && finalParts.length === 0;

  return (
    <>
      {workParts.length > 0 ? (
        <ChatWorkGroup
          parts={workParts}
          messageId={message.id}
          working={working}
          startedAt={message.startedAt}
          durationMs={message.durationMs}
        />
      ) : null}
      {finalParts.map((part) => (
        <MessageScrollerItem
          key={part.id}
          messageId={`${message.id}:${part.id}`}
          scrollAnchor={message.id === STREAMING_ID}
        >
          <div className="flex w-full min-w-0 justify-start">
            <div className="max-w-[88%] rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
              <ChatMarkdown content={part.content} />
            </div>
          </div>
        </MessageScrollerItem>
      ))}
    </>
  );
}
