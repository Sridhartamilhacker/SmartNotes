package sri.local.smart_notes.model.dto;

import jakarta.annotation.Nullable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import sri.local.smart_notes.model.Block;
import sri.local.smart_notes.model.BlockType;

public record BlockCreationRequest(
    @Nullable
    Long parentId,
    @NotNull
    BlockType type,
    @NotBlank
    String content,
    @Nullable
    Integer sortOrder
) {
    public Block toEntity(Long pageId){
        var block = new Block();
        block.setPageId(pageId);
        block.setParentBlockId(parentId);
        block.setType(type);
        block.setContent(content);
        if(sortOrder != null){
            block.setSortOrder(sortOrder);
        }
        return block;
    }
}
