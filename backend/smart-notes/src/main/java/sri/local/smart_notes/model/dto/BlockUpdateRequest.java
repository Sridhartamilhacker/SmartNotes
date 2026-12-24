package sri.local.smart_notes.model.dto;

import jakarta.annotation.Nullable;
import sri.local.smart_notes.model.BlockType;

import java.util.Map;

public record BlockUpdateRequest(
        @Nullable
        BlockType type,
        @Nullable
        String content,
        @Nullable
        Map<String,Object> properties,
        @Nullable
        Long parentBlockId,
        @Nullable
        Integer sortOrder

) {
}
