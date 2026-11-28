use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatSessionListItem {
    pub session_id: Uuid,
    pub updated_at: DateTime<Utc>,
    pub title: Option<String>,
    pub preview: String,
    pub turn_count: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatSessionListResponse {
    pub sessions: Vec<ChatSessionListItem>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ChatSessionWorkPart {
    Reasoning { content: String },
    Tool { name: String },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatSessionTurn {
    pub role: String,
    pub content: String,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub parts: Vec<ChatSessionWorkPart>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration_ms: Option<u64>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatSessionDetailResponse {
    pub session_id: Uuid,
    pub title: Option<String>,
    pub turns: Vec<ChatSessionTurn>,
    pub tokens_used: u64,
    pub last_prompt_tokens: u32,
    pub context_max: u32,
}
