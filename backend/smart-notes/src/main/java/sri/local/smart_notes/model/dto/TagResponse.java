package sri.local.smart_notes.model.dto;

import sri.local.smart_notes.model.Tag;

public record TagResponse(
        Long id,
        String name
) {
    public static TagResponse fromEntity (Tag tag){
        return new TagResponse(
                tag.getId(),
                tag.getName()
        );
    }
}
