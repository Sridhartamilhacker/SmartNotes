package sri.local.smart_notes.model.dto;

import sri.local.smart_notes.model.Block;
import sri.local.smart_notes.model.BlockType;

import java.time.Instant;
import java.util.Map;

public record BlockResponse(
        Long id,
        Long parentBlockId,
        BlockType type,
        String content,
        Map<String,Object> properties,
        Integer sortOrder,
        Instant createdAt,
        Instant updateAt
) {
    public static BlockResponse fromEntity(Block block){
        return new BlockResponse(
                block.getId(),
                block.getParentBlockId(),
                block.getType(),
                block.getContent(),
                block.getProperties(),
                block.getSortOrder(),
                block.getCreatedAt(),
                block.getUpdatedAt()
        );
    }
}
