use mc_api_types::{ChatContextServer, ChatStreamEvent};

use crate::config::AgentConfig;
use crate::error::ChatError;
use crate::llm::ChatMessage;
use crate::traits::SummaryStore;
use std::sync::Arc;
use tokio_util::sync::CancellationToken;

#[derive(Debug, Clone)]
pub struct AgentChatRequest {
    pub message: String,
    pub session_id: Option<String>,
    /// Rolling summary of conversation turns older than `history`.
    pub summary: Option<String>,
    /// Turns not yet covered by `summary`, oldest first.
    pub history: Vec<ChatMessage>,
    pub summary_store: Option<Arc<dyn SummaryStore>>,
    pub context_server: Option<ChatContextServer>,
    pub session_tokens_used: u64,
    pub last_turn_prompt_tokens: Option<u32>,
}

pub trait ChatAgent: Send + Sync {
    fn chat_stream(
        &self,
        request: AgentChatRequest,
        config: AgentConfig,
        cancel: CancellationToken,
    ) -> std::pin::Pin<Box<dyn futures::Stream<Item = Result<ChatStreamEvent, ChatError>> + Send>>;
}
