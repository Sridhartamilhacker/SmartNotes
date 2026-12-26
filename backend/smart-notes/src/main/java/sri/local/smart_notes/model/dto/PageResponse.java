package sri.local.smart_notes.model.dto;

import sri.local.smart_notes.model.Page;

import java.time.Instant;

public record PageResponse(
        Long id,
        Long parentId,
        String title,
        Integer sortOrder,
        String description,
        String cover,
        Instant createdAt,
        Instant updatedAt
) {
    public static PageResponse fromEntity(Page page){
        return new PageResponse(page.getId(),
                page.getParentId(),
                page.getTitle(),
                page.getSortOrder(),
                page.getDescription(),
                page.getCover(),
                page.getCreatedAt(),
                page.getUpdatedAt());
    }
}
