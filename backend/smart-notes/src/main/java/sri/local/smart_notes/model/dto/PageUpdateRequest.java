package sri.local.smart_notes.model.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PageUpdateRequest(
    @Pattern(regexp = ".*\\S.*", message = "Title must not be blank")
    @Size(max = 255)
    String title,
    String description,
    Integer sortOrder
) {

}
