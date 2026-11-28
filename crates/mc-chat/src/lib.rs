pub mod agent;
pub mod config;
pub mod error;
pub mod llm;
pub mod prompt;
pub mod tools;
pub mod traits;
pub mod types;

pub use agent::AgentLoop;
pub use config::AgentConfig;
pub use error::ChatError;
pub use llm::OpenAiLlmClient;
pub use llm::{ChatMessage, MessageRole};
pub use tools::ToolRegistry;
pub use traits::{ChatToolDeps, LlmClient, SummaryStore, TrackerRead};
pub use types::{AgentChatRequest, ChatAgent, FollowUp, FollowUpRequest};
