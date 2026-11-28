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
    pub last_turn_prompt_tokens: Option<u32>,
}

/// Input for the post-turn follow-up call.
#[derive(Debug, Clone)]
pub struct FollowUpRequest {
    pub user_message: String,
    pub assistant_message: String,
    /// Ask for a session title (the session has none yet).
    pub want_title: bool,
}

/// Generated follow-ups; empty when generation failed.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct FollowUp {
    pub title: Option<String>,
    pub suggestions: Vec<String>,
}

pub trait ChatAgent: Send + Sync {
    /// Never fails: any error is logged and yields an empty `FollowUp`.
    fn follow_up<'a>(
        &'a self,
        request: FollowUpRequest,
        config: &'a AgentConfig,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = FollowUp> + Send + 'a>>;

    fn chat_stream(
        &self,
        request: AgentChatRequest,
        config: AgentConfig,
        cancel: CancellationToken,
    ) -> std::pin::Pin<Box<dyn futures::Stream<Item = Result<ChatStreamEvent, ChatError>> + Send>>;
}

/// Maximum length, in characters, of a chat session title.
pub const MAX_TITLE_CHARS: usize = 60;
