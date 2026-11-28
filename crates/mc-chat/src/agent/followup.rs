//! Post-turn follow-ups: one non-streaming LLM call that proposes a session title (only when
//! the session has none yet) and a few follow-up questions the user could ask next.

use serde::Deserialize;

use crate::config::AgentConfig;
use crate::error::ChatError;
use crate::llm::types::{ChatCompletionRequest, ChatMessage, LlmRequestOptions, MessageRole};
use crate::traits::LlmClient;
use crate::types::{FollowUp, FollowUpRequest};

const MAX_SUGGESTIONS: usize = 3;
const MAX_TITLE_CHARS: usize = 60;
const MAX_SUGGESTION_CHARS: usize = 120;
const MAX_MESSAGE_CHARS: usize = 2000;
const MAX_OUTPUT_TOKENS: u32 = 400;

const SYSTEM_PROMPT: &str = "You write follow-ups for a chat with an assistant that answers \
questions about a Minecraft server tracker (server status, player counts, history, ASNs, IP \
lookups, comparisons) using the tracker's tools. Given the latest exchange, reply with ONLY a \
JSON object, no prose and no code fences: {\"title\": string|null, \"suggestions\": [string, \
string, string]}. \"suggestions\" are 3 short questions (under 12 words each) written in the \
user's voice, each answerable with the tracker's tools and building on the exchange. \"title\" \
is a descriptive conversation title of at most 6 words, with no quotes and no trailing \
punctuation; when the user message says a title is not needed, set it to null.";

#[derive(Debug, Deserialize)]
struct Raw {
    title: Option<String>,
    #[serde(default)]
    suggestions: Vec<String>,
}

pub async fn generate(
    llm: &dyn LlmClient,
    config: &AgentConfig,
    request: FollowUpRequest,
) -> FollowUp {
    match try_generate(llm, config, &request).await {
        Ok(follow_up) => follow_up,
        Err(err) => {
            tracing::warn!(error = %err, "failed to generate chat follow-ups");
            FollowUp::default()
        }
    }
}

async fn try_generate(
    llm: &dyn LlmClient,
    config: &AgentConfig,
    request: &FollowUpRequest,
) -> Result<FollowUp, ChatError> {
    let title_note = if request.want_title {
        "A title is needed."
    } else {
        "A title is not needed."
    };
    let prompt = format!(
        "{title_note}\n\nUser:\n{}\n\nAssistant:\n{}",
        truncate_chars(&request.user_message, MAX_MESSAGE_CHARS),
        truncate_chars(&request.assistant_message, MAX_MESSAGE_CHARS),
    );
    let response = llm
        .chat_completion(
            config,
            ChatCompletionRequest {
                model: config.primary_model().to_string(),
                messages: vec![
                    ChatMessage {
                        role: MessageRole::System,
                        content: Some(SYSTEM_PROMPT.to_string()),
                        tool_calls: None,
                        tool_call_id: None,
                    },
                    ChatMessage {
                        role: MessageRole::User,
                        content: Some(prompt),
                        tool_calls: None,
                        tool_call_id: None,
                    },
                ],
                tools: None,
                tool_choice: None,
                stream: false,
                options: LlmRequestOptions {
                    max_tokens: Some(MAX_OUTPUT_TOKENS),
                    parse_tool_calls: false,
                },
            },
        )
        .await?;
    let content = response
        .choices
        .into_iter()
        .next()
        .and_then(|choice| choice.message.content)
        .ok_or_else(|| ChatError::Llm("empty follow-up response".into()))?;
    let mut follow_up = parse_follow_up(&content)?;
    if !request.want_title {
        follow_up.title = None;
    }
    Ok(follow_up)
}

/// Parses the model's JSON reply, tolerating code fences and surrounding prose.
pub fn parse_follow_up(content: &str) -> Result<FollowUp, ChatError> {
    let start = content.find('{');
    let end = content.rfind('}');
    let json = match (start, end) {
        (Some(start), Some(end)) if start < end => &content[start..=end],
        _ => return Err(ChatError::Llm("follow-up reply has no JSON object".into())),
    };
    let raw: Raw = serde_json::from_str(json)
        .map_err(|err| ChatError::Llm(format!("invalid follow-up JSON: {err}")))?;

    let title = raw
        .title
        .map(|title| clean_title(&title))
        .filter(|title| !title.is_empty());
    let suggestions = raw
        .suggestions
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .map(|s| truncate_chars(&s, MAX_SUGGESTION_CHARS))
        .take(MAX_SUGGESTIONS)
        .collect();
    Ok(FollowUp { title, suggestions })
}

fn clean_title(title: &str) -> String {
    let trimmed = title
        .trim()
        .trim_matches(|c| matches!(c, '"' | '\'' | '`' | '\u{201c}' | '\u{201d}'))
        .trim_end_matches(|c: char| {
            matches!(c, '.' | '!' | '?' | ':' | ';' | ',') || c.is_whitespace()
        });
    truncate_chars(trimmed, MAX_TITLE_CHARS)
}

fn truncate_chars(text: &str, max: usize) -> String {
    text.chars().take(max).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_plain_json() {
        let parsed =
            parse_follow_up(r#"{"title":"Top servers","suggestions":["a?","b?","c?"]}"#).unwrap();
        assert_eq!(parsed.title.as_deref(), Some("Top servers"));
        assert_eq!(parsed.suggestions, vec!["a?", "b?", "c?"]);
    }

    #[test]
    fn strips_code_fences_and_prose() {
        let reply = "Sure:\n```json\n{\"title\": \"\\\"Hypixel trends.\\\"\", \"suggestions\": [\" one \", \"\", \"two\", \"three\", \"four\"]}\n```";
        let parsed = parse_follow_up(reply).unwrap();
        assert_eq!(parsed.title.as_deref(), Some("Hypixel trends"));
        assert_eq!(parsed.suggestions, vec!["one", "two", "three"]);
    }

    #[test]
    fn null_title_and_missing_suggestions() {
        let parsed = parse_follow_up(r#"{"title":null}"#).unwrap();
        assert_eq!(parsed.title, None);
        assert!(parsed.suggestions.is_empty());
    }

    #[test]
    fn rejects_garbage() {
        assert!(parse_follow_up("no json here").is_err());
        assert!(parse_follow_up("{not json}").is_err());
    }
}
