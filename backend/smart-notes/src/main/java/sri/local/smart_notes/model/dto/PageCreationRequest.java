package sri.local.smart_notes.model.dto;

import jakarta.annotation.Nullable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import sri.local.smart_notes.model.Page;

import java.util.Set;


public record PageCreationRequest (
        @Nullable
        Long parentId,
        @NotBlank
        @Size(max = 255)
        String title,
        @Nullable
        String description,
        Integer sortOrder

){
    public Page toEntity(){
        var page = new Page();
        page.setParentId(parentId);
        page.setTitle(title.trim());
        page.setDescription(description);
        if(sortOrder != null){
            page.setSortOrder(sortOrder);
        }
        return page;
    }
}
