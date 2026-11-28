DELETE FROM settings
WHERE key IN ('llm_provider', 'llm_parallel_slots', 'llm_thinking_effort');
