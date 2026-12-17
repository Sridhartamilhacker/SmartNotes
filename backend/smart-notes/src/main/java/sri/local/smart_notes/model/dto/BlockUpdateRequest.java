package sri.local.smart_notes.model.dto;

import jakarta.annotation.Nullable;
import sri.local.smart_notes.model.BlockType;

public record BlockUpdateRequest(
        @Nullable
        BlockType type,
        @Nullable
        String content,
        @Nullable
        Long parentBlockId,
        @Nullable
        Integer sortOrder

) {
}
