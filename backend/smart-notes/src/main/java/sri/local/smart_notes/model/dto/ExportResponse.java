package sri.local.smart_notes.model.dto;

public record ExportResponse(String fileName, byte[] fileStream) {
}
