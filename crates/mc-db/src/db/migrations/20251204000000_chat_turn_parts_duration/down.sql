ALTER TABLE chat_turns
    ADD COLUMN tool_names TEXT[] NOT NULL DEFAULT '{}';

UPDATE chat_turns
SET tool_names = ARRAY(
    SELECT p ->> 'name'
    FROM jsonb_array_elements(chat_turns.parts) WITH ORDINALITY AS e(p, ord)
    WHERE p ->> 'kind' = 'tool'
    ORDER BY ord
)
WHERE jsonb_array_length(parts) > 0;

ALTER TABLE chat_turns
    DROP COLUMN parts,
    DROP COLUMN duration_ms;
