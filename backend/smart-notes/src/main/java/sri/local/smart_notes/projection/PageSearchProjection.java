package sri.local.smart_notes.projection;

public interface PageSearchProjection {
    Long getPageId();
    String getTitle();
    Long getBlockId();
    String getMatchType();
    String getSnippet();
    Double getScore();
}
