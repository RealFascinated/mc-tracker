import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import type {
  ChatSessionListResponse,
  ChatSessionTurn,
  ChatTokenUsage,
} from "@/lib/api/chat";
import { ChatStreamError, streamChat } from "@/lib/api/chat";
import { errorMessage } from "@/lib/api/error-message";
import { useAuth } from "@/lib/auth/context";
import type { ChatQuota } from "@/lib/auth/types";
import { chatQuotaExempt } from "@/lib/user-flags";

import { STREAMING_ID } from "@/components/chat/lib/types";
import type { ChatMessage, ChatPart } from "@/components/chat/lib/types";
import {
  appendReasoningDelta,
  appendTextDelta,
  appendToolStart,
  assistantHasVisibleContent,
  assistantTextFromParts,
  closeStreamingReasoning,
  finalizeParts,
  markToolDone,
  turnsToAssistantParts,
} from "@/components/chat/lib/part-utils";
import { useChatServerContext } from "@/hooks/chat/use-chat-server-context";

function elapsedSince(message: ChatMessage): number | undefined {
  return message.startedAt !== undefined
    ? Date.now() - message.startedAt
    : undefined;
}

function updateStreamingMessage(
  current: ChatMessage[],
  updater: (parts: ChatPart[]) => ChatPart[],
): ChatMessage[] {
  return current.map((message) => {
    if (message.id !== STREAMING_ID) {
      return message;
    }
    const parts = updater(message.parts ?? []);
    return {
      ...message,
      parts,
      content: assistantTextFromParts(parts),
    };
  });
}

export function useChatSession() {
  const { user, refreshUser } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string>(() => crypto.randomUUID());
  const [isStreaming, setIsStreaming] = useState(false);
  const [tokenUsage, setTokenUsage] = useState<ChatTokenUsage | null>(null);
  const [quotaUsed, setQuotaUsed] = useState<number | null>(null);
  const [truncatedNotice, setTruncatedNotice] = useState(false);
  const [sessionTitle, setSessionTitle] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const serverContext = useChatServerContext();
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const chatQuota = useMemo((): ChatQuota | null => {
    if (!user || chatQuotaExempt(user.flags) || !user.chatQuota) {
      return null;
    }
    return { ...user.chatQuota, used: quotaUsed ?? user.chatQuota.used };
  }, [user, quotaUsed]);

  const quotaExceeded = chatQuota !== null && chatQuota.used >= chatQuota.limit;

  useEffect(() => {
    if (user?.chatQuota) {
      setQuotaUsed(user.chatQuota.used);
    } else {
      setQuotaUsed(null);
    }
  }, [user]);

  const pickSuggestion = useCallback((text: string) => {
    setInput(text);
    inputRef.current?.focus();
  }, []);

  const cancelStream = useCallback(() => {
    const controller = abortRef.current;
    if (!controller) {
      return;
    }
    controller.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setMessages((current) => {
      const streaming = current.find((message) => message.id === STREAMING_ID);
      if (!streaming) {
        return current;
      }
      const withoutStreaming = current.filter(
        (message) => message.id !== STREAMING_ID,
      );
      if (!assistantHasVisibleContent(streaming)) {
        return withoutStreaming;
      }
      const parts = finalizeParts(streaming.parts ?? []);
      return [
        ...withoutStreaming,
        {
          ...streaming,
          id: crypto.randomUUID(),
          parts,
          content: assistantTextFromParts(parts),
          durationMs: elapsedSince(streaming),
        },
      ];
    });
  }, []);

  const startNewChat = useCallback(() => {
    cancelStream();
    setMessages([]);
    setTokenUsage(null);
    setInput("");
    setIsStreaming(false);
    setTruncatedNotice(false);
    setSessionTitle(null);
    setSuggestions([]);
    setSessionId(crypto.randomUUID());
    inputRef.current?.focus();
  }, [cancelStream]);

  const loadSession = useCallback(
    (
      id: string,
      turns: ChatSessionTurn[],
      sessionUsage?: {
        tokensUsed: number;
        lastPromptTokens: number;
        contextMax: number;
      },
      title?: string | null,
    ) => {
      cancelStream();
      setSessionId(id);
      setTruncatedNotice(false);
      setSessionTitle(title ?? null);
      setSuggestions([]);
      setMessages(
        turns.map((turn, index) => {
          if (turn.role === "user") {
            return {
              id: crypto.randomUUID(),
              role: turn.role,
              content: turn.content,
            };
          }
          const parts = turnsToAssistantParts(turn.content, turn.toolNames);
          const previous = index > 0 ? turns[index - 1] : undefined;
          const elapsed =
            previous?.role === "user"
              ? Date.parse(turn.createdAt) - Date.parse(previous.createdAt)
              : Number.NaN;
          return {
            id: crypto.randomUUID(),
            role: turn.role,
            content: turn.content,
            parts: parts.length > 0 ? parts : undefined,
            durationMs:
              Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : undefined,
          };
        }),
      );
      if (sessionUsage && sessionUsage.tokensUsed > 0) {
        setTokenUsage({
          promptTokens: sessionUsage.lastPromptTokens,
          completionTokens: 0,
          contextMax: sessionUsage.contextMax,
        });
      } else {
        setTokenUsage(null);
      }
      setInput("");
      setIsStreaming(false);
    },
    [cancelStream],
  );

  const canStartNewChat = messages.length > 0 || isStreaming;

  const runAssistantTurn = useCallback(
    async (userText: string, options: { appendUserMessage: boolean }) => {
      cancelStream();
      setSuggestions([]);

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: userText,
      };

      const nextMessages = options.appendUserMessage
        ? [
            ...messages,
            userMessage,
            {
              id: STREAMING_ID,
              role: "assistant" as const,
              content: "",
              parts: [],
              startedAt: Date.now(),
            },
          ]
        : [
            ...(messages.at(-1)?.role === "error"
              ? messages.slice(0, -1)
              : messages),
            {
              id: STREAMING_ID,
              role: "assistant" as const,
              content: "",
              parts: [],
              startedAt: Date.now(),
            },
          ];

      setMessages(nextMessages);
      setIsStreaming(true);
      setTruncatedNotice(false);

      // A previous stream may still be open, delivering post-answer title/suggestions.
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamChat(
          {
            message: userText,
            contextServer: serverContext,
            sessionId,
          },
          (event) => {
            switch (event.type) {
              case "toolStart":
                setMessages((current) =>
                  updateStreamingMessage(current, (parts) =>
                    appendToolStart(parts, event.name),
                  ),
                );
                break;
              case "toolDone":
                setMessages((current) =>
                  updateStreamingMessage(current, (parts) =>
                    markToolDone(parts, event.name),
                  ),
                );
                break;
              case "delta":
                setMessages((current) =>
                  updateStreamingMessage(current, (parts) =>
                    appendTextDelta(parts, event.content),
                  ),
                );
                break;
              case "reasoningDelta":
                setMessages((current) =>
                  updateStreamingMessage(current, (parts) =>
                    appendReasoningDelta(parts, event.content),
                  ),
                );
                break;
              case "usage":
                setTokenUsage(event.usage);
                setMessages((current) =>
                  updateStreamingMessage(current, (parts) =>
                    closeStreamingReasoning(parts),
                  ),
                );
                break;
              case "title":
                setSessionTitle(event.title);
                queryClient.setQueryData<ChatSessionListResponse>(
                  ["chat-sessions"],
                  (current) =>
                    current
                      ? {
                          ...current,
                          sessions: current.sessions.map((session) =>
                            session.sessionId === sessionId
                              ? { ...session, title: event.title }
                              : session,
                          ),
                        }
                      : current,
                );
                break;
              case "suggestions":
                setSuggestions(event.suggestions);
                break;
              case "error":
                throw new ChatStreamError(event.message, 0);
              case "done":
                // The answer is complete; title/suggestions may still arrive on this stream.
                setIsStreaming(false);
                if (event.truncated) {
                  setTruncatedNotice(true);
                }
                if (event.usage) {
                  setTokenUsage(event.usage);
                }
                if (event.quotaUsed !== undefined && chatQuota) {
                  setQuotaUsed((current) =>
                    current !== null
                      ? current + event.quotaUsed!
                      : chatQuota.used + event.quotaUsed!,
                  );
                } else if (chatQuota) {
                  void refreshUser();
                }
                setMessages((current) =>
                  current.map((message) => {
                    if (message.id !== STREAMING_ID) {
                      return message;
                    }
                    const parts = finalizeParts(message.parts ?? []);
                    return {
                      ...message,
                      id: crypto.randomUUID(),
                      parts,
                      content: assistantTextFromParts(parts),
                      durationMs: elapsedSince(message),
                    };
                  }),
                );
                break;
            }
          },
          controller.signal,
        );
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const errorText = errorMessage(error, "Chat request failed");
        if (
          error instanceof ChatStreamError &&
          error.status === 429 &&
          chatQuota
        ) {
          setQuotaUsed(chatQuota.limit);
        }
        setMessages((current) => {
          const streaming = current.find(
            (message) => message.id === STREAMING_ID,
          );
          const withoutStreaming = current.filter(
            (message) => message.id !== STREAMING_ID,
          );
          const next: ChatMessage[] = [...withoutStreaming];

          if (streaming && assistantHasVisibleContent(streaming)) {
            const parts = finalizeParts(streaming.parts ?? []);
            next.push({
              ...streaming,
              id: crypto.randomUUID(),
              parts,
              content: assistantTextFromParts(parts),
              durationMs: elapsedSince(streaming),
            });
          }

          next.push({
            id: crypto.randomUUID(),
            role: "error",
            content: errorText,
            retryPrompt: userText,
          });

          return next;
        });
      } finally {
        if (abortRef.current === controller) {
          setIsStreaming(false);
          abortRef.current = null;
        }
      }
    },
    [
      cancelStream,
      messages,
      serverContext,
      sessionId,
      chatQuota,
      refreshUser,
      queryClient,
    ],
  );

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming || quotaExceeded) {
      return;
    }

    setInput("");
    await runAssistantTurn(text, { appendUserMessage: true });
  }, [input, isStreaming, quotaExceeded, runAssistantTurn]);

  const retryMessage = useCallback(
    async (prompt: string) => {
      const text = prompt.trim();
      if (!text || isStreaming || quotaExceeded) {
        return;
      }

      await runAssistantTurn(text, { appendUserMessage: false });
    },
    [isStreaming, quotaExceeded, runAssistantTurn],
  );

  return {
    messages,
    input,
    setInput,
    isStreaming,
    tokenUsage,
    chatQuota,
    quotaExceeded,
    serverContext,
    sessionId,
    sessionTitle,
    suggestions,
    truncatedNotice,
    inputRef,
    pickSuggestion,
    cancelStream,
    startNewChat,
    loadSession,
    canStartNewChat,
    sendMessage,
    retryMessage,
  };
}
