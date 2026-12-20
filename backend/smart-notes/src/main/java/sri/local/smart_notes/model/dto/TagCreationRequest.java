package sri.local.smart_notes.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import sri.local.smart_notes.model.Tag;

public record TagCreationRequest(
        @NotBlank
        @Size(max = 50)
        String name
) {
    public Tag toEntity(Long userId){
        Tag tag = new Tag();
        tag.setUserId(userId);
        tag.setName(name.trim());
        return tag;
    }
}
