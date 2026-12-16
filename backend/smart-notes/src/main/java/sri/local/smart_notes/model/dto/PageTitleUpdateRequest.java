package sri.local.smart_notes.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PageTitleUpdateRequest(
    @NotBlank
    @Size(max = 255)
    String title
) {

}
