use std::time::Duration;

#[derive(Debug, Clone)]
pub struct AgentConfig {
    pub llm_base_url: String,
    pub llm_models: Vec<String>,
    pub max_tool_rounds: u32,
    pub tool_max_tokens: u32,
    pub final_max_tokens: u32,
    pub context_max: u32,
    pub context_reserve: u32,
    pub timeout: Duration,
    pub api_key: Option<String>,
    pub thinking_enabled: bool,
}

impl AgentConfig {
    pub fn api_key(&self) -> Option<&str> {
        self.api_key.as_deref().filter(|key| !key.is_empty())
    }

    pub fn base_url(&self) -> &str {
        self.llm_base_url.trim_end_matches('/')
    }

    pub fn primary_model(&self) -> &str {
        self.llm_models
            .first()
            .map(String::as_str)
            .filter(|model| !model.is_empty())
            .unwrap_or("default")
    }
}
