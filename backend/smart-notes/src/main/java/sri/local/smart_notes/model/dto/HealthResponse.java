package sri.local.smart_notes.model.dto;

import java.time.Instant;

public record HealthResponse(String status, String db, Instant timestamp) {
}
