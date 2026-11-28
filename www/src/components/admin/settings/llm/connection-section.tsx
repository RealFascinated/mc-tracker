import { SettingsField, SettingsSubsection } from "../fields";
import type { AdminSettingsSectionProps } from "../section-props";
import { Input } from "@/components/ui/input";

export function LlmConnectionSettingsSubsection({
  values,
  loaded,
  apiKeyDraft,
  setApiKeyDraft,
  updateString,
}: AdminSettingsSectionProps) {
  return (
    <SettingsSubsection
      title="Connection"
      description="Endpoint and credentials."
    >
      <SettingsField
        label="Base URL"
        htmlFor="llm-base-url"
        hint="OpenAI-compatible API base. Chat is disabled when empty."
      >
        <Input
          id="llm-base-url"
          value={values.llmBaseUrl}
          onChange={(event) => updateString("llmBaseUrl", event.target.value)}
          placeholder="https://api.openai.com/v1"
          spellCheck={false}
          className="font-mono"
        />
      </SettingsField>
      <SettingsField
        label="API key"
        htmlFor="llm-api-key"
        hint="Bearer token for the API. Set-only — leave blank to keep the current key."
      >
        <Input
          id="llm-api-key"
          type="password"
          autoComplete="new-password"
          placeholder={loaded.llmApiKeyConfigured ? "********" : undefined}
          value={apiKeyDraft ?? ""}
          onChange={(event) => setApiKeyDraft(event.target.value)}
          spellCheck={false}
          className="max-w-md"
        />
      </SettingsField>
    </SettingsSubsection>
  );
}
