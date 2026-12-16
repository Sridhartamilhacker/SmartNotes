package sri.local.smart_notes.model.dto;

import java.time.Instant;

public record PageResponse(
    Long id,
    Long parent_id,
    String title,
    int sortOrder,
    String description,
    Instant createdAt,
    Instant updatedAt
) {
}
