import {
  SettingsField,
  SettingsFieldGrid,
  SettingsSubsection,
} from "../fields";
import type { AdminSettingsSectionProps } from "../section-props";
import { Input } from "@/components/ui/input";

export function LlmContextSettingsSubsection({
  values,
  updateNumber,
}: AdminSettingsSectionProps) {
  return (
    <SettingsSubsection
      title="Context window"
      description="Token budget for each prompt. Older conversation history is summarized automatically when it nears the limit."
      bordered
    >
      <SettingsFieldGrid columns={2}>
        <SettingsField
          label="Context max tokens"
          htmlFor="llm-context-max"
          hint="Model context window used for budgeting."
        >
          <Input
            id="llm-context-max"
            type="number"
            min={1}
            value={values.llmContextMax}
            onChange={(event) =>
              updateNumber("llmContextMax", event.target.value)
            }
            inputMode="numeric"
          />
        </SettingsField>
        <SettingsField
          label="Reserve tokens"
          htmlFor="llm-context-reserve"
          hint="Tokens reserved for the model completion. Must be less than context max."
        >
          <Input
            id="llm-context-reserve"
            type="number"
            min={1}
            value={values.llmContextReserve}
            onChange={(event) =>
              updateNumber("llmContextReserve", event.target.value)
            }
            inputMode="numeric"
          />
        </SettingsField>
      </SettingsFieldGrid>
    </SettingsSubsection>
  );
}
