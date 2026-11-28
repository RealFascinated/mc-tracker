use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone)]
pub struct ChatSessionRow {
    pub id: Uuid,
    pub user_id: Uuid,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone)]
pub struct ChatTurnRow {
    pub id: Uuid,
    pub session_id: Uuid,
    pub seq: i32,
    pub role: String,
    pub content: String,
    /// Ordered reasoning and tool steps the assistant took before its answer.
    pub parts: Vec<ChatWorkPart>,
    /// Wall-clock time the assistant turn took; absent for user turns.
    pub duration_ms: Option<u64>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ChatWorkPart {
    Reasoning { content: String },
    Tool { name: String },
}

#[derive(Debug, Clone)]
pub struct ChatSessionSummary {
    pub id: Uuid,
    pub updated_at: DateTime<Utc>,
    pub title: Option<String>,
    pub preview: String,
    pub turn_count: i64,
}
