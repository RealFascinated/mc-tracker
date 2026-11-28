INSERT INTO settings (key, value) VALUES
  ('llm_provider', 'openai_compatible'),
  ('llm_parallel_slots', '2'),
  ('llm_thinking_effort', 'medium')
ON CONFLICT (key) DO NOTHING;
