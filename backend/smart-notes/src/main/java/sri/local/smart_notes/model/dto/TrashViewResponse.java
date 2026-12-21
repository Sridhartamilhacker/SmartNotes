package sri.local.smart_notes.model.dto;

import java.time.Instant;

public record TrashViewResponse(
        Long id,
        Long parentId,
        String title,
        Instant deletedAt
) {
}
