package sri.local.smart_notes.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import sri.local.smart_notes.service.ImportExportService;

import java.nio.charset.StandardCharsets;

@RestController
@RequiredArgsConstructor
public class ImportExportController {
    private final ImportExportService service;

    @GetMapping(value = "/api/{userId}/pages/{pageId}/export", produces = MediaType.TEXT_MARKDOWN_VALUE)
    public ResponseEntity<Resource> export(@PathVariable Long userId, @PathVariable Long pageId){
        var res = service.export(userId,pageId);
        var stream = new ByteArrayResource(res.fileStream());
        var disposition = ContentDisposition.attachment().filename(res.fileName(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok()
                .contentType(new MediaType(MediaType.TEXT_MARKDOWN,StandardCharsets.UTF_8))
                .contentLength(res.fileStream().length)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(stream);
    }
}
