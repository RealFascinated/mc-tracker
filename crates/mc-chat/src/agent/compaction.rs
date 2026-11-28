//! Conversation compaction: when the prompt nears the token budget, older history is
//! summarized by one LLM call and replaced by that summary (recent turns stay verbatim).

use crate::config::AgentConfig;
use crate::error::ChatError;
use crate::llm::types::{
    ChatCompletionRequest, ChatMessage, LlmRequestOptions, MessageRole, ToolDefinition,
};
use crate::traits::LlmClient;
use crate::types::AgentChatRequest;

/// Compact once the estimated prompt exceeds this share of the available budget.
const TRIGGER_PCT: u64 = 80;
/// Share of the available budget kept verbatim after compaction.
const KEEP_RECENT_PCT: u64 = 30;
const CHARS_PER_TOKEN: usize = 4;
const MESSAGE_OVERHEAD_TOKENS: u32 = 4;

const SUMMARY_SYSTEM_PROMPT: &str = "You compress chat conversations. Write a concise summary of \
the conversation below so an assistant can continue it seamlessly. Preserve: the user's goals and \
open questions, concrete facts and figures found (server names, ids, numbers), decisions made, and \
any preferences the user stated. If a previous summary is provided, merge it into the new one. Use \
short bullet points, no preamble, and do not address the user.";

pub const SUMMARY_MESSAGE_PREFIX: &str =
    "Summary of the earlier part of this conversation (older messages were removed):\n";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Compacted {
    pub summary: String,
    /// Number of leading history messages folded into `summary`.
    pub covered: usize,
}

pub fn estimate_text_tokens(text: &str) -> u32 {
    (text.len().div_ceil(CHARS_PER_TOKEN)) as u32
}

pub fn estimate_message_tokens(message: &ChatMessage) -> u32 {
    let mut tokens = MESSAGE_OVERHEAD_TOKENS;
    if let Some(content) = &message.content {
        tokens += estimate_text_tokens(content);
    }
    if let Some(calls) = &message.tool_calls {
        for call in calls {
            tokens += estimate_text_tokens(&call.function.name)
                + estimate_text_tokens(&call.function.arguments);
        }
    }
    tokens
}

pub fn available_budget(config: &AgentConfig) -> u32 {
    config.context_max.saturating_sub(config.context_reserve)
}

fn percent(value: u32, pct: u64) -> u32 {
    (u64::from(value) * pct / 100) as u32
}

/// Returns how many leading `history` messages should be summarized so the remaining tail fits
/// in `keep_budget` tokens. The tail always starts at a user message, so an assistant tool call
/// is never separated from its tool results. Returns 0 when there is nothing to summarize.
pub fn plan_split(history: &[ChatMessage], keep_budget: u32) -> usize {
    let mut tail_tokens = 0u32;
    let mut candidate = history.len();
    for (index, message) in history.iter().enumerate().rev() {
        tail_tokens = tail_tokens.saturating_add(estimate_message_tokens(message));
        if tail_tokens > keep_budget {
            break;
        }
        candidate = index;
    }
    history[candidate..]
        .iter()
        .position(|m| m.role == MessageRole::User)
        .map_or(history.len(), |offset| candidate + offset)
}

/// Estimated prompt tokens for a turn: system prompt + tools + summary + history + new message.
pub fn estimate_prompt_tokens(
    system: &ChatMessage,
    tool_defs: &[ToolDefinition],
    summary: Option<&str>,
    history: &[ChatMessage],
    new_message: &str,
) -> u32 {
    let tools = serde_json::to_string(tool_defs)
        .map(|json| estimate_text_tokens(&json))
        .unwrap_or(0);
    let summary = summary.map_or(0, |s| estimate_text_tokens(s) + MESSAGE_OVERHEAD_TOKENS);
    let history: u32 = history.iter().map(estimate_message_tokens).sum();
    estimate_message_tokens(system)
        .saturating_add(tools)
        .saturating_add(summary)
        .saturating_add(history)
        .saturating_add(estimate_text_tokens(new_message) + MESSAGE_OVERHEAD_TOKENS)
}

/// Prompt size above which compaction triggers.
pub fn compact_threshold(config: &AgentConfig) -> u32 {
    percent(available_budget(config), TRIGGER_PCT)
}

/// Estimated tokens of an assembled prompt, split by category.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct PromptEstimate {
    pub system: u32,
    pub tools: u32,
    pub summary: u32,
    pub messages: u32,
    pub tool_results: u32,
}

/// Splits an assembled prompt (as built by `ContextBuilder::build_prompt_messages`, plus any
/// tool rounds) into categories. System messages: the first is the system prompt, later ones
/// are the compaction summary.
pub fn estimate_prompt_breakdown(
    messages: &[ChatMessage],
    tool_defs: &[ToolDefinition],
) -> PromptEstimate {
    let mut out = PromptEstimate {
        tools: serde_json::to_string(tool_defs)
            .map(|json| estimate_text_tokens(&json))
            .unwrap_or(0),
        ..Default::default()
    };
    let mut seen_system = false;
    for message in messages {
        let tokens = estimate_message_tokens(message);
        match message.role {
            MessageRole::System if !seen_system => {
                seen_system = true;
                out.system = out.system.saturating_add(tokens);
            }
            MessageRole::System => out.summary = out.summary.saturating_add(tokens),
            MessageRole::Tool => out.tool_results = out.tool_results.saturating_add(tokens),
            MessageRole::User | MessageRole::Assistant => {
                out.messages = out.messages.saturating_add(tokens)
            }
        }
    }
    out
}

pub fn should_compact(estimated_prompt: u32, budget: u32) -> bool {
    budget > 0 && u64::from(estimated_prompt) * 100 > u64::from(budget) * TRIGGER_PCT
}

fn render_transcript(previous: Option<&str>, messages: &[ChatMessage], max_chars: usize) -> String {
    let mut out = String::new();
    if let Some(previous) = previous {
        out.push_str("Previous summary:\n");
        out.push_str(previous);
        out.push_str("\n\nNew messages:\n");
    }
    for message in messages {
        let label = match message.role {
            MessageRole::User => "User",
            MessageRole::Assistant => "Assistant",
            MessageRole::Tool => "Tool result",
            MessageRole::System => "System",
        };
        if let Some(content) = message.content.as_deref().filter(|c| !c.is_empty()) {
            out.push_str(label);
            out.push_str(": ");
            out.push_str(content);
            out.push('\n');
        }
        if let Some(calls) = &message.tool_calls {
            for call in calls {
                out.push_str(&format!(
                    "Assistant called tool {}({})\n",
                    call.function.name, call.function.arguments
                ));
            }
        }
    }
    if out.len() > max_chars {
        let mut start = out.len() - max_chars;
        while !out.is_char_boundary(start) {
            start += 1;
        }
        out = format!("[...earlier messages omitted...]\n{}", &out[start..]);
    }
    out
}

/// Summarizes the older part of the history when the prompt would exceed the budget.
/// Returns `Ok(None)` when no compaction is needed or possible.
pub async fn compact_if_needed(
    llm: &dyn LlmClient,
    config: &AgentConfig,
    request: &AgentChatRequest,
    system: &ChatMessage,
    tool_defs: &[ToolDefinition],
    new_message: &str,
) -> Result<Option<Compacted>, ChatError> {
    let budget = available_budget(config);
    let estimated = estimate_prompt_tokens(
        system,
        tool_defs,
        request.summary.as_deref(),
        &request.history,
        new_message,
    );
    if !should_compact(estimated, budget) {
        return Ok(None);
    }
    let covered = plan_split(&request.history, percent(budget, KEEP_RECENT_PCT));
    if covered == 0 {
        return Ok(None);
    }

    let transcript_cap = budget as usize * CHARS_PER_TOKEN / 2;
    let transcript = render_transcript(
        request.summary.as_deref(),
        &request.history[..covered],
        transcript_cap,
    );
    let response = llm
        .chat_completion(
            config,
            ChatCompletionRequest {
                model: config.primary_model().to_string(),
                messages: vec![
                    ChatMessage {
                        role: MessageRole::System,
                        content: Some(SUMMARY_SYSTEM_PROMPT.to_string()),
                        tool_calls: None,
                        tool_call_id: None,
                    },
                    ChatMessage {
                        role: MessageRole::User,
                        content: Some(transcript),
                        tool_calls: None,
                        tool_call_id: None,
                    },
                ],
                tools: None,
                tool_choice: None,
                stream: false,
                options: LlmRequestOptions {
                    max_tokens: Some(config.final_max_tokens),
                    parse_tool_calls: false,
                },
            },
        )
        .await?;
    let summary = response
        .choices
        .into_iter()
        .next()
        .and_then(|choice| choice.message.content)
        .map(|text| text.trim().to_string())
        .filter(|text| !text.is_empty())
        .ok_or_else(|| ChatError::Llm("empty summary".into()))?;
    Ok(Some(Compacted { summary, covered }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::llm::types::{ToolCall, ToolCallFunction};

    fn msg(role: MessageRole, content: &str) -> ChatMessage {
        ChatMessage {
            role,
            content: Some(content.into()),
            tool_calls: None,
            tool_call_id: None,
        }
    }

    fn tool_call_msg() -> ChatMessage {
        ChatMessage {
            role: MessageRole::Assistant,
            content: None,
            tool_calls: Some(vec![ToolCall {
                id: "1".into(),
                call_type: "function".into(),
                function: ToolCallFunction {
                    name: "get_server".into(),
                    arguments: "{}".into(),
                },
            }]),
            tool_call_id: None,
        }
    }

    /// Each message is 4 overhead + 10 tokens = 14.
    fn m(role: MessageRole) -> ChatMessage {
        msg(role, &"x".repeat(40))
    }

    #[test]
    fn breakdown_matches_prompt_estimate() {
        let msg = |role, text: &str| ChatMessage {
            role,
            content: Some(text.to_string()),
            tool_calls: None,
            tool_call_id: None,
        };
        let messages = vec![
            msg(MessageRole::System, "system prompt"),
            msg(MessageRole::System, "summary"),
            msg(MessageRole::User, "hello"),
            msg(MessageRole::Tool, "result data"),
        ];
        let est = estimate_prompt_breakdown(&messages, &[]);
        assert!(est.system > 0 && est.summary > 0 && est.messages > 0 && est.tool_results > 0);
        assert_eq!(
            est.system + est.tools + est.summary + est.messages + est.tool_results,
            messages.iter().map(estimate_message_tokens).sum::<u32>() + est.tools
        );
    }

    #[test]
    fn everything_fits_summarizes_nothing() {
        let history = vec![m(MessageRole::User), m(MessageRole::Assistant)];
        assert_eq!(plan_split(&history, 1_000), 0);
    }

    #[test]
    fn keeps_recent_turns_within_budget() {
        let history = vec![
            m(MessageRole::User),
            m(MessageRole::Assistant),
            m(MessageRole::User),
            m(MessageRole::Assistant),
            m(MessageRole::User),
            m(MessageRole::Assistant),
        ];
        // 28 tokens per turn: budget 60 keeps the last two turns.
        assert_eq!(plan_split(&history, 60), 2);
        // budget 30 keeps only the last turn.
        assert_eq!(plan_split(&history, 30), 4);
    }

    #[test]
    fn tail_starts_on_a_user_message() {
        let history = vec![
            m(MessageRole::User),
            m(MessageRole::Assistant),
            m(MessageRole::User),
            m(MessageRole::Assistant),
        ];
        // Budget for 3 messages lands mid-turn (index 1); split moves forward to the user at 2.
        assert_eq!(plan_split(&history, 45), 2);
    }

    #[test]
    fn never_splits_tool_call_from_results() {
        let history = vec![
            m(MessageRole::User),
            tool_call_msg(),
            msg(MessageRole::Tool, "result"),
            m(MessageRole::Assistant),
            m(MessageRole::User),
            m(MessageRole::Assistant),
        ];
        let split = plan_split(&history, 40);
        assert_eq!(split, 4);
        assert_eq!(history[split].role, MessageRole::User);
    }

    #[test]
    fn oversized_latest_turn_is_summarized_entirely() {
        let history = vec![m(MessageRole::User), m(MessageRole::Assistant)];
        assert_eq!(plan_split(&history, 5), 2);
    }

    #[test]
    fn trigger_threshold_is_eighty_percent_of_budget() {
        assert!(!should_compact(800, 1_000));
        assert!(should_compact(801, 1_000));
        assert!(!should_compact(10, 0));
    }

    #[test]
    fn transcript_includes_previous_summary_and_clips_front() {
        let history = vec![
            msg(MessageRole::User, "hello"),
            msg(MessageRole::Assistant, "hi"),
        ];
        let text = render_transcript(Some("old"), &history, 10_000);
        assert!(text.contains("Previous summary:\nold"));
        assert!(text.contains("User: hello\nAssistant: hi"));
        let clipped = render_transcript(None, &history, 8);
        assert!(clipped.starts_with("[...earlier messages omitted...]"));
        assert!(clipped.ends_with("hi\n"));
    }
}
