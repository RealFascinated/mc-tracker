INSERT INTO settings (key, value) VALUES
  ('llm_context_max_turns', '10')
ON CONFLICT (key) DO NOTHING;
