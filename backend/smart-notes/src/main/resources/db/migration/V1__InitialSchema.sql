CREATE TABLE pages (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    user_id     BIGINT       NOT NULL DEFAULT 1,
    parent_id   BIGINT       NULL,
    title       VARCHAR(255) NOT NULL DEFAULT 'Untitled',
    description TEXT         NULL,
    sort_order  INT          NOT NULL DEFAULT 1000,
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_pages_tree (user_id, is_deleted, parent_id, sort_order),
    CONSTRAINT fk_pages_parent FOREIGN KEY (parent_id) REFERENCES pages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE blocks (
    id              BIGINT      NOT NULL AUTO_INCREMENT,
    page_id         BIGINT      NOT NULL,
    parent_block_id BIGINT      NULL,
    type            VARCHAR(32) NOT NULL,
    content         TEXT        NOT NULL,
    sort_order      INT         NOT NULL DEFAULT 1000,
    is_deleted      BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_blocks_page (page_id, sort_order),
    KEY idx_blocks_parent (parent_block_id),
    CONSTRAINT fk_blocks_page   FOREIGN KEY (page_id)         REFERENCES pages (id)  ON DELETE CASCADE,
    CONSTRAINT fk_blocks_parent FOREIGN KEY (parent_block_id) REFERENCES blocks (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;