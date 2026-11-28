ALTER TABLE chat_sessions
    ADD COLUMN summary TEXT,
    ADD COLUMN summary_through_seq INTEGER NOT NULL DEFAULT 0;
