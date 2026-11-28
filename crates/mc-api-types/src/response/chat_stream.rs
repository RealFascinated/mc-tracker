use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatTokenUsage {
    pub prompt_tokens: u32,
    pub completion_tokens: u32,
    pub context_max: u32,
    pub turn_total_tokens: u32,
    pub compact_at: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub breakdown: Option<ChatTokenBreakdown>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cached_tokens: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cache_write_tokens: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reasoning_tokens: Option<u32>,
}

/// Estimated split of `prompt_tokens`, scaled so the parts sum to the provider-reported total.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatTokenBreakdown {
    pub system: u32,
    pub tools: u32,
    pub summary: u32,
    pub messages: u32,
    pub tool_results: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatToolCallRecord {
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum ChatStreamEvent {
    ToolStart {
        name: String,
    },
    ToolDone {
        name: String,
    },
    Delta {
        content: String,
    },
    ReasoningDelta {
        content: String,
    },
    Usage {
        usage: ChatTokenUsage,
    },
    Done {
        #[serde(rename = "toolCalls")]
        tool_calls: Vec<ChatToolCallRecord>,
        #[serde(skip_serializing_if = "Option::is_none")]
        usage: Option<ChatTokenUsage>,
        #[serde(default)]
        truncated: bool,
        #[serde(skip_serializing_if = "Option::is_none", rename = "finishReason")]
        finish_reason: Option<String>,
        #[serde(skip_serializing_if = "Option::is_none", rename = "quotaUsed")]
        quota_used: Option<u32>,
        /// Wall-clock time from request start to the final answer.
        #[serde(rename = "durationMs")]
        duration_ms: u64,
    },
    Title {
        title: String,
    },
    Suggestions {
        suggestions: Vec<String>,
    },
    Error {
        message: String,
    },
}
