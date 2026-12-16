package sri.local.smart_notes.model.dto;

import sri.local.smart_notes.model.BlockType;

import java.time.Instant;

public record BlockResponse(
        Long id,
        Long parentBlockId,
        BlockType type,
        String content,
        int sortOrder,
        Instant createdAt,
        Instant updateAt
) {
}
