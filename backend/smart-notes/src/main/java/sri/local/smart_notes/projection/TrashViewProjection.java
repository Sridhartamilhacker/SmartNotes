package sri.local.smart_notes.projection;

import java.time.Instant;

public interface TrashViewProjection {
    Long getId();
    Long getParentId();
    String getTitle();
    Instant getDeletedAt();
}
