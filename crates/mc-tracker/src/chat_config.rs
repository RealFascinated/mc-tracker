use std::sync::Arc;
use std::time::Duration;

use mc_chat::{
    AgentConfig, AgentLoop, ChatAgent, ChatToolDeps, LlmClient, OpenAiLlmClient, ToolRegistry,
};
use mc_insights::InsightsChat;
use mc_settings::{chat_enabled, SettingKey, SettingsStore};

use crate::manager::ServerManager;

pub fn build_chat_agent(
    manager: Arc<ServerManager>,
    chat_insights: Arc<InsightsChat>,
) -> Arc<dyn ChatAgent> {
    let llm: Arc<dyn LlmClient> = Arc::new(OpenAiLlmClient::new());
    let deps = ChatToolDeps {
        tracker: Arc::clone(&manager) as Arc<dyn mc_chat::TrackerRead>,
        insights: chat_insights,
    };
    Arc::new(AgentLoop::new(llm, ToolRegistry::default_tools(), deps))
}

pub fn agent_config(store: &SettingsStore) -> Result<AgentConfig, String> {
    let api_key = store.cached_str(SettingKey::LlmApiKey);
    Ok(AgentConfig {
        llm_base_url: store.cached_str(SettingKey::LlmBaseUrl),
        llm_models: store.cached_string_list(SettingKey::LlmModels),
        max_tool_rounds: store.cached_u32(SettingKey::LlmMaxToolRounds),
        tool_max_tokens: store.cached_u32(SettingKey::LlmToolMaxTokens),
        final_max_tokens: store.cached_u32(SettingKey::LlmFinalMaxTokens),
        context_max: store.cached_u32(SettingKey::LlmContextMax),
        context_reserve: store.cached_u32(SettingKey::LlmContextReserve),
        timeout: Duration::from_secs(store.cached_u64(SettingKey::LlmTimeoutSecs)),
        api_key: if api_key.is_empty() {
            None
        } else {
            Some(api_key)
        },
        thinking_enabled: store.cached_bool(SettingKey::LlmThinkingEnabled),
    })
}

pub fn chat_enabled_for(store: &SettingsStore) -> bool {
    chat_enabled(&store.cached_str(SettingKey::LlmBaseUrl))
}
