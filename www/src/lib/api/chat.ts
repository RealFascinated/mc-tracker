import { apiUrl } from "@/lib/api/url";
import { apiFetch } from "@/lib/api/client";

export type ChatContextServer = {
  serverId: string;
  serverName: string;
};

export type ChatRequest = {
  message: string;
  sessionId: string;
  contextServer?: ChatContextServer;
};

export type ChatToolCallRecord = {
  name: string;
};

export type ChatTokenBreakdown = {
  system: number;
  tools: number;
  summary: number;
  messages: number;
  toolResults: number;
};

export type ChatTokenUsage = {
  promptTokens: number;
  completionTokens: number;
  contextMax: number;
  /** Token count where auto-compaction triggers; absent for sessions loaded from history. */
  compactAt?: number;
  /** Estimated split of promptTokens; absent for sessions loaded from history. */
  breakdown?: ChatTokenBreakdown;
  cachedTokens?: number;
  cacheWriteTokens?: number;
  reasoningTokens?: number;
};

export type ChatStreamEvent =
  | { type: "toolStart"; name: string }
  | { type: "toolDone"; name: string }
  | { type: "delta"; content: string }
  | { type: "reasoningDelta"; content: string }
  | { type: "usage"; usage: ChatTokenUsage }
  | {
      type: "done";
      toolCalls?: ChatToolCallRecord[];
      usage?: ChatTokenUsage;
      truncated?: boolean;
      finishReason?: string;
      quotaUsed?: number;
      durationMs: number;
    }
  | { type: "title"; title: string }
  | { type: "suggestions"; suggestions: string[] }
  | { type: "error"; message: string };

export type ChatSessionListItem = {
  sessionId: string;
  updatedAt: string;
  title: string | null;
  preview: string;
  turnCount: number;
};

export type ChatSessionListResponse = {
  sessions: ChatSessionListItem[];
};

export type ChatSessionWorkPart =
  { kind: "reasoning"; content: string } | { kind: "tool"; name: string };

export type ChatSessionTurn = {
  role: "user" | "assistant";
  content: string;
  /** Ordered reasoning and tool steps taken before the answer. */
  parts?: ChatSessionWorkPart[];
  /** Server-measured time the assistant turn took, in ms. */
  durationMs?: number;
  createdAt: string;
};

export type ChatSessionDetailResponse = {
  sessionId: string;
  title: string | null;
  turns: ChatSessionTurn[];
  tokensUsed: number;
  lastPromptTokens: number;
  contextMax: number;
};

export class ChatStreamError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ChatStreamError";
    this.status = status;
  }
}

export function fetchChatSessions() {
  return apiFetch<ChatSessionListResponse>("/chat/sessions");
}

export function fetchChatSession(sessionId: string) {
  return apiFetch<ChatSessionDetailResponse>(`/chat/sessions/${sessionId}`);
}

export function deleteChatSession(sessionId: string) {
  return apiFetch<void>(`/chat/sessions/${sessionId}`, { method: "DELETE" });
}

export function renameChatSession(sessionId: string, title: string) {
  return apiFetch<void>(`/chat/sessions/${sessionId}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

async function errorMessageFromResponse(response: Response): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const text = await response.text();
    const dataLine = text.split("\n").find((line) => line.startsWith("data: "));
    if (dataLine) {
      try {
        const payload = JSON.parse(
          dataLine.slice("data: ".length),
        ) as ChatStreamEvent;
        if (payload.type === "error" && payload.message) {
          return payload.message;
        }
      } catch {
        // Fall through to status text.
      }
    }
  }

  if (contentType.includes("application/json")) {
    try {
      const error = (await response.json()) as {
        code?: string;
        message?: string;
      };
      if (error.message) {
        return error.message;
      }
    } catch {
      // Response may have no JSON body.
    }
  }

  if (response.status === 401) {
    return "Log in to use chat";
  }

  return response.statusText || "Chat request failed";
}

export async function streamChat(
  body: ChatRequest,
  onEvent: (event: ChatStreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(apiUrl("/chat"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      message: body.message,
      sessionId: body.sessionId,
      contextServer: body.contextServer,
    }),
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    const message = await errorMessageFromResponse(response);
    throw new ChatStreamError(message, response.status);
  }

  const stream = response.body;
  if (!stream) {
    throw new ChatStreamError("Empty response body", response.status);
  }

  const reader = stream.getReader();
  const decoder = new TextDecoder();
  try {
    await readSseStream(reader, decoder, "", onEvent, signal);
  } finally {
    reader.releaseLock();
  }
}

function dispatchSseFrames(
  buffer: string,
  onEvent: (event: ChatStreamEvent) => void,
) {
  const frames = buffer.split("\n\n");
  const remainder = frames.pop() ?? "";
  for (const frame of frames) {
    const dataLine = frame
      .split("\n")
      .find((line) => line.startsWith("data: "));
    if (!dataLine) {
      continue;
    }
    const payload = dataLine.slice("data: ".length);
    if (!payload) {
      continue;
    }
    onEvent(JSON.parse(payload) as ChatStreamEvent);
  }
  return remainder;
}

async function readSseStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  decoder: TextDecoder,
  buffer: string,
  onEvent: (event: ChatStreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  const { done, value } = await reader.read();
  if (done) {
    return;
  }

  const nextBuffer = buffer + decoder.decode(value, { stream: true });
  await readSseStream(
    reader,
    decoder,
    dispatchSseFrames(nextBuffer, onEvent),
    onEvent,
    signal,
  );
}
