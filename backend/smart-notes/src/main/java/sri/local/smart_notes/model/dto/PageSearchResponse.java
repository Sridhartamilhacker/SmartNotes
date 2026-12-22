package sri.local.smart_notes.model.dto;


public record PageSearchResponse(
        Long pageId,
        String title,
        Long blockId,
        String matchType,
        String snippet,
        Double score
) {
}
