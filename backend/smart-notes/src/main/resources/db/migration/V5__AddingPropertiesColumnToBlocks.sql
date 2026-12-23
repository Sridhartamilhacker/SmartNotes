ALTER TABLE blocks
    ADD COLUMN properties LONGTEXT NULL
        CHECK (properties IS NULL OR JSON_VALID(properties))
        AFTER content;