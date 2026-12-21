package sri.local.smart_notes.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sri.local.smart_notes.model.dto.TrashViewResponse;
import sri.local.smart_notes.service.PageService;

@RestController
@RequestMapping(value = "/api/{userId}/trash", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
public class TrashController {
    private final PageService pageService;

    @GetMapping
    public ResponseEntity<Page<TrashViewResponse>> getAllDeletedPages(@PathVariable Long userId,
                                                                      @RequestParam(defaultValue = "0") int page,
                                                                      @RequestParam(defaultValue = "20") int size){
        int safePage = Math.max(page,0);
        int safeSize = Math.clamp(size,1,50);
        Pageable pageable = PageRequest.of(safePage,safeSize);
        var pages = pageService.getAllDeletedPages(userId,pageable);
        return ResponseEntity.ok(pages);
    }
    @PostMapping("/{pageId}")
    public ResponseEntity<Void> restore(@PathVariable Long userId, @PathVariable Long pageId){
        boolean isSuccess = pageService.restoreSoftDeletedPages(userId,pageId);
        if(!isSuccess){
            throw new RuntimeException("Page restoration failed");
        }
        return ResponseEntity.noContent().build();
    }
}
