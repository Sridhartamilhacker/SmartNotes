ALTER TABLE pages  ADD COLUMN deleted_at DATETIME(3) NULL;
ALTER TABLE blocks ADD COLUMN deleted_at DATETIME(3) NULL;

ALTER TABLE blocks
    ADD INDEX idx_blocks_page_live (page_id, is_deleted, sort_order),
    DROP INDEX idx_blocks_page;