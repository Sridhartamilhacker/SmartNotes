package sri.local.smart_notes.model.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.Set;

public record PageUpdateRequest(
    @Pattern(regexp = ".*\\S.*", message = "Title must not be blank")
    @Size(max = 255)
    String title,
    String description,
    @Size(max = 512)
    String cover,
    Integer sortOrder,
    Set<Long> tagIds
) {

}
