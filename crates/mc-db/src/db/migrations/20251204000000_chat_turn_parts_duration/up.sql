ALTER TABLE chat_turns
    ADD COLUMN parts JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN duration_ms BIGINT;

UPDATE chat_turns
SET parts = (
    SELECT jsonb_agg(jsonb_build_object('kind', 'tool', 'name', t.name) ORDER BY t.ord)
    FROM unnest(chat_turns.tool_names) WITH ORDINALITY AS t(name, ord)
)
WHERE cardinality(tool_names) > 0;

ALTER TABLE chat_turns
    DROP COLUMN tool_names;
