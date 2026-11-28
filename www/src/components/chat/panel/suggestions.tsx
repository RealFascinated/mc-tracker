import { useMemo, useState } from "react";
import { MessageCircleIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DEFAULT_SUGGESTIONS,
  pickRotatingSuggestions,
  serverSuggestions,
} from "@/components/chat/lib/constants";

const EMPTY_SUGGESTION_COUNT = 4;

const SUGGESTION_CHIP_CLASS =
  "h-auto whitespace-normal rounded-lg border-border bg-card px-3 py-1.5 text-center text-xs font-normal hover:bg-muted dark:border-border dark:bg-card dark:hover:bg-muted";

function SuggestionChip({
  label,
  disabled,
  onPick,
}: {
  label: string;
  disabled: boolean;
  onPick: (text: string) => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={() => onPick(label)}
      className={SUGGESTION_CHIP_CLASS}
    >
      {label}
    </Button>
  );
}

function EmptySuggestions({
  disabled,
  onPick,
  rotationKey,
  serverName,
}: {
  disabled: boolean;
  onPick: (text: string) => void;
  rotationKey: string;
  serverName?: string;
}) {
  const allSuggestions = useMemo(
    () =>
      serverName ? serverSuggestions(serverName) : [...DEFAULT_SUGGESTIONS],
    [serverName],
  );
  const [offset] = useState(() =>
    Math.floor(Math.random() * allSuggestions.length),
  );
  const suggestions = useMemo(
    () =>
      pickRotatingSuggestions(allSuggestions, EMPTY_SUGGESTION_COUNT, offset),
    [allSuggestions, offset],
  );

  return (
    <div className="flex flex-col items-center gap-3 px-2 py-8 text-center">
      <MessageCircleIcon className="text-muted-foreground size-8 stroke-1" />
      <p className="text-sm font-medium text-foreground">
        {serverName ? `Ask about ${serverName}` : "Ask about tracked servers"}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {suggestions.map((suggestion, index) => (
          <SuggestionChip
            key={`${rotationKey}-${offset}-${index}-${suggestion}`}
            label={suggestion}
            disabled={disabled}
            onPick={onPick}
          />
        ))}
      </div>
    </div>
  );
}

export function ChatSuggestions({
  disabled,
  onPick,
  rotationKey = "",
  serverName,
  suggestions = [],
  variant = "empty",
}: {
  disabled: boolean;
  onPick: (text: string) => void;
  rotationKey?: string;
  serverName?: string;
  suggestions?: readonly string[];
  variant?: "empty" | "follow-up";
}) {
  if (variant === "follow-up") {
    if (suggestions.length === 0) {
      return null;
    }
    return (
      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion, index) => (
          <SuggestionChip
            key={`${index}-${suggestion}`}
            label={suggestion}
            disabled={disabled}
            onPick={onPick}
          />
        ))}
      </div>
    );
  }

  return (
    <EmptySuggestions
      disabled={disabled}
      onPick={onPick}
      rotationKey={rotationKey}
      serverName={serverName}
    />
  );
}
