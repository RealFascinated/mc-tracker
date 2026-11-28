use mc_api_types::{ChatTokenBreakdown, ChatTokenUsage};

use crate::agent::compaction::{compact_threshold, estimate_prompt_breakdown, PromptEstimate};
use crate::llm::types::{ChatMessage, ToolDefinition};

use crate::config::AgentConfig;
use crate::llm::types::{ChatCompletionChunk, CompletionUsage};

#[derive(Debug, Clone, Default)]
pub struct TurnUsageAccumulator {
    last_prompt_estimate: PromptEstimate,
    peak_prompt_tokens: u32,
    total_completion_tokens: u32,
    total_reasoning_tokens: u32,
    turn_total_tokens: u32,
    cached_tokens: Option<u32>,
    cache_write_tokens: Option<u32>,
}

impl TurnUsageAccumulator {
    /// Records the category estimate of the prompt about to be sent for the current round.
    pub fn record_prompt(&mut self, messages: &[ChatMessage], tool_defs: &[ToolDefinition]) {
        self.last_prompt_estimate = estimate_prompt_breakdown(messages, tool_defs);
    }

    pub fn merge_round(&mut self, round: &CompletionUsage) {
        self.peak_prompt_tokens = self.peak_prompt_tokens.max(round.prompt_tokens);
        self.total_completion_tokens = self
            .total_completion_tokens
            .saturating_add(round.completion_tokens);
        self.turn_total_tokens = self.turn_total_tokens.saturating_add(round.total_tokens);
        if let Some(details) = round.completion_tokens_details {
            self.total_reasoning_tokens = self
                .total_reasoning_tokens
                .saturating_add(details.reasoning_tokens);
        }
        if let Some(details) = round.prompt_tokens_details {
            if details.cached_tokens > 0 {
                self.cached_tokens =
                    Some(self.cached_tokens.unwrap_or(0).max(details.cached_tokens));
            }
            if details.cache_write_tokens > 0 {
                self.cache_write_tokens = Some(
                    self.cache_write_tokens
                        .unwrap_or(0)
                        .max(details.cache_write_tokens),
                );
            }
        }
    }

    pub fn merge_chunk(&mut self, chunk: &ChatCompletionChunk) {
        if let Some(usage) = chunk.usage {
            self.merge_round(&usage);
        }
    }

    pub fn turn_total_tokens(&self) -> u32 {
        self.turn_total_tokens
    }

    pub fn peak_prompt_tokens(&self) -> u32 {
        self.peak_prompt_tokens
    }

    fn breakdown(&self) -> Option<ChatTokenBreakdown> {
        let e = self.last_prompt_estimate;
        let parts = scale_to_total(
            [e.system, e.tools, e.summary, e.messages, e.tool_results],
            self.peak_prompt_tokens,
        )?;
        Some(ChatTokenBreakdown {
            system: parts[0],
            tools: parts[1],
            summary: parts[2],
            messages: parts[3],
            tool_results: parts[4],
        })
    }

    pub fn to_chat_token_usage(&self, config: &AgentConfig) -> ChatTokenUsage {
        ChatTokenUsage {
            prompt_tokens: self.peak_prompt_tokens,
            completion_tokens: self.total_completion_tokens,
            context_max: config.context_max,
            turn_total_tokens: self.turn_total_tokens,
            compact_at: compact_threshold(config),
            breakdown: self.breakdown(),
            cached_tokens: self.cached_tokens,
            cache_write_tokens: self.cache_write_tokens,
            reasoning_tokens: if self.total_reasoning_tokens > 0 {
                Some(self.total_reasoning_tokens)
            } else {
                None
            },
        }
    }
}

/// Scales `parts` proportionally so they sum exactly to `total` (largest remainder method).
/// Returns `None` when there is nothing to distribute.
fn scale_to_total(parts: [u32; 5], total: u32) -> Option<[u32; 5]> {
    let sum: u64 = parts.iter().map(|&p| u64::from(p)).sum();
    if sum == 0 || total == 0 {
        return None;
    }
    let mut out = [0u32; 5];
    let mut remainders = [(0u64, 0usize); 5];
    let mut assigned = 0u32;
    for (i, &part) in parts.iter().enumerate() {
        let scaled = u64::from(part) * u64::from(total);
        out[i] = (scaled / sum) as u32;
        remainders[i] = (scaled % sum, i);
        assigned += out[i];
    }
    remainders.sort_by_key(|b| std::cmp::Reverse(b.0));
    for &(_, i) in remainders.iter().take((total - assigned) as usize) {
        out[i] += 1;
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::llm::types::{CompletionTokensDetails, PromptTokensDetails};

    #[test]
    fn accumulates_across_rounds() {
        let mut acc = TurnUsageAccumulator::default();
        acc.merge_round(&CompletionUsage {
            prompt_tokens: 500,
            completion_tokens: 50,
            total_tokens: 550,
            ..Default::default()
        });
        acc.merge_round(&CompletionUsage {
            prompt_tokens: 800,
            completion_tokens: 30,
            total_tokens: 830,
            completion_tokens_details: Some(CompletionTokensDetails {
                reasoning_tokens: 12,
            }),
            prompt_tokens_details: Some(PromptTokensDetails {
                cached_tokens: 400,
                cache_write_tokens: 0,
            }),
        });
        assert_eq!(acc.peak_prompt_tokens(), 800);
        assert_eq!(acc.turn_total_tokens(), 1_380);
        assert!(acc.breakdown().is_none());
        let usage = acc.to_chat_token_usage(&AgentConfig {
            llm_base_url: String::new(),
            llm_models: vec![],
            max_tool_rounds: 1,
            tool_max_tokens: 1,
            final_max_tokens: 1,
            context_max: 16_384,
            context_reserve: 0,
            timeout: std::time::Duration::from_secs(1),
            api_key: None,
            thinking_enabled: false,
        });
        assert_eq!(usage.turn_total_tokens, 1_380);
        assert_eq!(usage.completion_tokens, 80);
        assert_eq!(usage.reasoning_tokens, Some(12));
        assert_eq!(usage.cached_tokens, Some(400));
    }

    #[test]
    fn breakdown_sums_to_prompt_tokens() {
        let mut acc = TurnUsageAccumulator {
            last_prompt_estimate: PromptEstimate {
                system: 333,
                tools: 777,
                summary: 0,
                messages: 101,
                tool_results: 59,
            },
            ..Default::default()
        };
        acc.merge_round(&CompletionUsage {
            prompt_tokens: 1_234,
            completion_tokens: 1,
            total_tokens: 1_235,
            ..Default::default()
        });
        let b = acc.breakdown().unwrap();
        assert_eq!(
            b.system + b.tools + b.summary + b.messages + b.tool_results,
            1_234
        );
        assert_eq!(b.summary, 0);
    }
}
