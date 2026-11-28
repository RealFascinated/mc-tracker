use crate::agent::compaction::SUMMARY_MESSAGE_PREFIX;
use crate::config::AgentConfig;
use crate::llm::types::{ChatMessage, MessageRole};
use crate::prompt::system_prompt;
use crate::types::AgentChatRequest;

pub struct ContextBuilder;

const USAGE_TRIM_THRESHOLD_PCT: u32 = 85;

impl ContextBuilder {
    pub fn system_message() -> ChatMessage {
        ChatMessage {
            role: MessageRole::System,
            content: Some(system_prompt()),
            tool_calls: None,
            tool_call_id: None,
        }
    }

    pub fn user_message_content(request: &AgentChatRequest) -> String {
        user_message_content(request)
    }

    pub fn build_prompt_messages(
        config: &AgentConfig,
        request: &AgentChatRequest,
    ) -> (Vec<ChatMessage>, bool) {
        let mut messages = vec![Self::system_message()];

        if let Some(summary) = &request.summary {
            messages.push(ChatMessage {
                role: MessageRole::System,
                content: Some(format!("{SUMMARY_MESSAGE_PREFIX}{summary}")),
                tool_calls: None,
                tool_call_id: None,
            });
        }

        let mut history_messages: Vec<ChatMessage> = request.history.clone();
        let mut truncated = false;

        if should_trim_from_last_usage(config, request.last_turn_prompt_tokens)
            && truncate_one_turn_pair(&mut history_messages)
        {
            truncated = true;
        }

        messages.extend(history_messages);
        messages.push(ChatMessage {
            role: MessageRole::User,
            content: Some(Self::user_message_content(request)),
            tool_calls: None,
            tool_call_id: None,
        });

        (messages, truncated)
    }
}

fn should_trim_from_last_usage(config: &AgentConfig, last_turn_prompt_tokens: Option<u32>) -> bool {
    let Some(prompt_tokens) = last_turn_prompt_tokens else {
        return false;
    };
    if config.context_max == 0 {
        return false;
    }
    let threshold = config
        .context_max
        .saturating_mul(USAGE_TRIM_THRESHOLD_PCT)
        .saturating_div(100);
    prompt_tokens >= threshold
}

fn user_message_content(request: &AgentChatRequest) -> String {
    let Some(ctx) = &request.context_server else {
        return request.message.clone();
    };
    format!(
        "[Viewing server: {} ({}). Use this server_id for get_server or compare_servers — do not call list_servers or search_servers for this server.]\n\n{}",
        ctx.server_name, ctx.server_id, request.message
    )
}

fn truncate_one_turn_pair(messages: &mut Vec<ChatMessage>) -> bool {
    let user_indices: Vec<usize> = messages
        .iter()
        .enumerate()
        .filter(|(_, m)| m.role == MessageRole::User)
        .map(|(i, _)| i)
        .collect();
    if user_indices.is_empty() {
        return false;
    }
    let drop_from = user_indices[0];
    let drop_to = user_indices.get(1).copied().unwrap_or(messages.len());
    messages.drain(drop_from..drop_to);
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn usage_trim_when_last_prompt_near_limit() {
        let config = AgentConfig {
            llm_base_url: String::new(),
            llm_models: vec![],
            max_tool_rounds: 1,
            tool_max_tokens: 1,
            final_max_tokens: 1,
            context_max: 1_000,
            context_reserve: 0,
            timeout: std::time::Duration::from_secs(1),
            api_key: None,
            thinking_enabled: false,
        };
        assert!(should_trim_from_last_usage(&config, Some(900)));
        assert!(!should_trim_from_last_usage(&config, Some(100)));
    }
}
