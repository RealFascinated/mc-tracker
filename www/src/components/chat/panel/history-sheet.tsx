import { useQuery } from "@tanstack/react-query";
import {
  HistoryIcon,
  MessageSquareTextIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ChatSessionListItem } from "@/lib/api/chat";
import {
  deleteChatSession,
  fetchChatSession,
  fetchChatSessions,
  renameChatSession,
} from "@/lib/api/chat";
import { errorMessage } from "@/lib/api/error-message";
import { cn } from "cnfast";

type PendingDelete = {
  sessionId: string;
  label: string;
};

type ChatHistorySheetProps = {
  activeSessionId: string;
  onLoadSession: (
    sessionId: string,
    turns: Awaited<ReturnType<typeof fetchChatSession>>["turns"],
    sessionUsage: Pick<
      Awaited<ReturnType<typeof fetchChatSession>>,
      "tokensUsed" | "lastPromptTokens" | "contextMax"
    >,
    title: string | null,
  ) => void;
  onDeleteActiveSession: () => void;
  onStartNewChat: () => void;
};

const GROUP_ORDER = ["Today", "Yesterday", "Previous 7 days", "Older"] as const;
type GroupLabel = (typeof GROUP_ORDER)[number];

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function groupSessions(sessions: ChatSessionListItem[]) {
  const now = new Date();
  const today = startOfDay(now);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - 7);

  const groups = new Map<GroupLabel, ChatSessionListItem[]>();
  for (const session of sessions) {
    const updated = new Date(session.updatedAt);
    let label: GroupLabel = "Older";
    if (Number.isNaN(updated.getTime())) {
      label = "Older";
    } else if (updated >= today) {
      label = "Today";
    } else if (updated >= yesterday) {
      label = "Yesterday";
    } else if (updated >= weekStart) {
      label = "Previous 7 days";
    }
    groups.set(label, [...(groups.get(label) ?? []), session]);
  }

  return GROUP_ORDER.filter((label) => groups.has(label)).map((label) => ({
    label,
    sessions: groups.get(label) ?? [],
  }));
}

function formatShortAge(value: string) {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) {
    return "";
  }
  const minutes = Math.floor((Date.now() - time) / 60_000);
  if (minutes < 1) {
    return "now";
  }
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return `${days}d`;
  }
  const months = Math.floor(days / 30);
  if (months < 12) {
    return `${months}mo`;
  }
  return `${Math.floor(months / 12)}y`;
}

function HistoryLoadingSkeleton() {
  return (
    <ul className="flex flex-col gap-1" aria-hidden>
      {Array.from({ length: 5 }, (_, index) => (
        <li
          key={index}
          className="bg-muted/40 flex h-10 items-center gap-3 rounded-lg border border-transparent px-3"
        >
          <Skeleton className="h-3.5 flex-1 rounded-sm" />
          <Skeleton className="h-3 w-6 rounded-sm" />
        </li>
      ))}
    </ul>
  );
}

export function ChatHistorySheet({
  activeSessionId,
  onLoadSession,
  onDeleteActiveSession,
  onStartNewChat,
}: ChatHistorySheetProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const renameCommittedRef = useRef(false);
  const renameSubmittingRef = useRef(false);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["chat-sessions"],
    queryFn: fetchChatSessions,
    enabled: open,
  });

  const sessionCount = data?.sessions.length ?? 0;
  const normalizedQuery = query.trim().toLowerCase();
  const filteredSessions = useMemo(() => {
    const sessions = data?.sessions ?? [];
    if (!normalizedQuery) {
      return sessions;
    }
    return sessions.filter((session) =>
      (session.title ?? "").toLowerCase().includes(normalizedQuery),
    );
  }, [data?.sessions, normalizedQuery]);
  const groups = useMemo(
    () => groupSessions(filteredSessions),
    [filteredSessions],
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery("");
      setRenamingId(null);
    }
  }

  async function handleSelect(sessionId: string) {
    try {
      const detail = await fetchChatSession(sessionId);
      onLoadSession(
        detail.sessionId,
        detail.turns,
        {
          tokensUsed: detail.tokensUsed,
          lastPromptTokens: detail.lastPromptTokens,
          contextMax: detail.contextMax,
        },
        detail.title,
      );
      setOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  function startRename(session: ChatSessionListItem) {
    renameCommittedRef.current = false;
    setRenamingId(session.sessionId);
    setRenameValue(session.title ?? "");
  }

  function cancelRename() {
    if (renameSubmittingRef.current) {
      return;
    }
    setRenamingId(null);
  }

  async function commitRename() {
    if (!renamingId || renameSubmittingRef.current) {
      return;
    }
    const title = renameValue.trim();
    if (!title) {
      setRenamingId(null);
      return;
    }
    renameCommittedRef.current = true;
    renameSubmittingRef.current = true;
    const sessionId = renamingId;
    setRenamingId(null);
    try {
      await renameChatSession(sessionId, title);
      await refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      renameSubmittingRef.current = false;
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) {
      return;
    }
    setDeleting(true);
    try {
      await deleteChatSession(pendingDelete.sessionId);
      if (pendingDelete.sessionId === activeSessionId) {
        onDeleteActiveSession();
      }
      setPendingDelete(null);
      await refetch();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  function handleStartNewChat() {
    onStartNewChat();
    setOpen(false);
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Chat history"
            onClick={() => setOpen(true)}
          >
            <HistoryIcon />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          Chat history
        </TooltipContent>
      </Tooltip>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          showCloseButton
          className="flex max-h-[min(42rem,88vh)] min-h-[min(24rem,70vh)] w-[calc(100%-1.5rem)] max-w-[30rem] flex-col gap-0 overflow-hidden p-0 sm:max-w-[30rem]"
        >
          <DialogHeader className="flex-row items-center gap-2 px-4 pt-3.5 pr-12 pb-2.5">
            <DialogTitle className="flex-1 text-sm font-semibold">
              Chats
            </DialogTitle>
            <DialogDescription className="sr-only">
              Your saved conversations, grouped by when they were last updated.
            </DialogDescription>
            <span className="bg-secondary text-muted-foreground rounded-full px-1.5 py-0.5 text-xs tabular-nums">
              {isPending ? "—" : sessionCount}
            </span>
          </DialogHeader>

          <div className="flex gap-2 px-3.5 pb-3">
            <div className="relative flex-1">
              <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
              <Input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search chats"
                aria-label="Search chats"
                className="h-8 pr-9 pl-8 text-sm"
              />
              <Kbd className="border-border bg-transparent pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 border text-[10px]">
                /
              </Kbd>
            </div>
            <Button
              type="button"
              size="sm"
              className="h-8 gap-1.5 px-2.5 font-semibold"
              onClick={handleStartNewChat}
            >
              <PlusIcon />
              New
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto border-t px-1.5 py-1.5">
            {isPending ? <HistoryLoadingSkeleton /> : null}
            {isError ? (
              <Alert variant="destructive" className="m-1.5 rounded-lg">
                <AlertTitle>Failed to load history</AlertTitle>
                <AlertDescription>
                  Check your connection and try again.
                </AlertDescription>
              </Alert>
            ) : null}
            {!isPending && !isError && sessionCount === 0 ? (
              <Empty className="m-1.5 rounded-lg border border-dashed border-border">
                <EmptyHeader>
                  <EmptyMedia>
                    <MessageSquareTextIcon className="text-muted-foreground size-8 stroke-1" />
                  </EmptyMedia>
                  <EmptyTitle>No conversations yet</EmptyTitle>
                  <EmptyDescription>
                    Chats you finish will show up here so you can pick up where
                    you left off.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : null}
            {!isPending &&
            !isError &&
            sessionCount > 0 &&
            groups.length === 0 ? (
              <p className="text-muted-foreground px-2.5 py-8 text-center text-sm">
                No chats match “{query.trim()}”.
              </p>
            ) : null}
            {!isPending && !isError && groups.length > 0
              ? groups.map((group) => (
                  <div key={group.label} role="group" aria-label={group.label}>
                    <div className="text-muted-foreground px-2.5 pt-2.5 pb-1 text-[11px] font-medium tracking-wider uppercase">
                      {group.label}
                    </div>
                    <ul className="flex flex-col gap-1">
                      {group.sessions.map((session) => {
                        const isActive = session.sessionId === activeSessionId;
                        const isRenaming = renamingId === session.sessionId;
                        const label = session.title ?? "Untitled chat";
                        const untitled = session.title === null;

                        return (
                          <li key={session.sessionId}>
                            <div
                              className={cn(
                                "group/row relative flex h-10 items-center gap-2 rounded-lg border px-3 transition-colors",
                                isActive
                                  ? "bg-accent hover:bg-accent border-transparent before:absolute before:inset-y-[9px] before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
                                  : "bg-muted/40 hover:bg-secondary hover:border-border border-transparent",
                              )}
                            >
                              <button
                                type="button"
                                className="absolute inset-0 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                aria-label={`Open chat: ${label}`}
                                onClick={() =>
                                  void handleSelect(session.sessionId)
                                }
                              />
                              {isRenaming ? (
                                <input
                                  autoFocus
                                  value={renameValue}
                                  onChange={(event) =>
                                    setRenameValue(event.target.value)
                                  }
                                  onFocus={(event) =>
                                    event.currentTarget.select()
                                  }
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter") {
                                      event.preventDefault();
                                      void commitRename();
                                    } else if (event.key === "Escape") {
                                      event.preventDefault();
                                      cancelRename();
                                    }
                                  }}
                                  onBlur={() => {
                                    if (!renameCommittedRef.current) {
                                      cancelRename();
                                    }
                                  }}
                                  aria-label="Chat title"
                                  className="border-ring bg-background focus-visible:ring-ring/50 relative z-10 h-7 min-w-0 flex-1 rounded-md border px-2 text-sm outline-none focus-visible:ring-3"
                                />
                              ) : (
                                <span
                                  className={cn(
                                    "pointer-events-none relative min-w-0 flex-1 truncate text-sm",
                                    untitled && "text-muted-foreground italic",
                                  )}
                                >
                                  {label}
                                </span>
                              )}
                              {!isRenaming ? (
                                <>
                                  <time
                                    dateTime={session.updatedAt}
                                    className="text-muted-foreground pointer-events-none relative shrink-0 text-[11px] tabular-nums group-hover/row:hidden group-focus-within/row:hidden max-sm:hidden"
                                  >
                                    {formatShortAge(session.updatedAt)}
                                  </time>
                                  <div className="relative z-10 hidden shrink-0 items-center gap-0.5 group-focus-within/row:flex group-hover/row:flex max-sm:flex">
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-xs"
                                          className="text-muted-foreground hover:text-foreground"
                                          aria-label={`Rename chat: ${label}`}
                                          onClick={() => startRename(session)}
                                        >
                                          <PencilIcon />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent side="top" sideOffset={6}>
                                        Rename
                                      </TooltipContent>
                                    </Tooltip>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-xs"
                                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                          aria-label={`Delete chat: ${label}`}
                                          onClick={() =>
                                            setPendingDelete({
                                              sessionId: session.sessionId,
                                              label,
                                            })
                                          }
                                        >
                                          <Trash2Icon />
                                        </Button>
                                      </TooltipTrigger>
                                      <TooltipContent side="top" sideOffset={6}>
                                        Delete
                                      </TooltipContent>
                                    </Tooltip>
                                  </div>
                                </>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              : null}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !deleting) {
            setPendingDelete(null);
          }
        }}
      >
        <AlertDialogContent className="rounded-lg sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete ? (
                <>
                  <span className="text-foreground font-medium">
                    {pendingDelete.label}
                  </span>{" "}
                  will be permanently removed. This cannot be undone.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
