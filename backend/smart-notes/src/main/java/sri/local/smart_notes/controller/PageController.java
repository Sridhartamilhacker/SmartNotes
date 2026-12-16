package sri.local.smart_notes.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import sri.local.smart_notes.model.dto.BlockResponse;
import sri.local.smart_notes.model.dto.PageResponse;
import sri.local.smart_notes.model.dto.PageTitleUpdateRequest;
import sri.local.smart_notes.service.BlockService;
import sri.local.smart_notes.service.PageService;

import java.util.List;

@RestController
@RequestMapping(value = "/api/{userId}/pages", produces = "application/json")
@RequiredArgsConstructor
public class PageController {
    private final PageService pageService;
    private final BlockService blockService;
    @GetMapping
    public ResponseEntity<List<PageResponse>> getAllRootPages(@PathVariable Long userId){
        var pages = pageService.findAllRootPagesByUser(userId);
        return ResponseEntity.ok(pages);
    }
    @GetMapping(params = "pageId")
    public ResponseEntity<List<PageResponse>> getAllChildPages(@PathVariable Long userId, @RequestParam Long pageId){
        var pages = pageService.findAllChildPages(userId,pageId);
        return ResponseEntity.ok(pages);
    }
    @GetMapping("/{pageId}")
    public ResponseEntity<List<BlockResponse>> getAllBlocksByPage(@PathVariable Long pageId){
        var blocks = blockService.findAllBlocksByPage(pageId);
        return ResponseEntity.ok(blocks);
    }

    @PatchMapping("/{pageId}")
    public ResponseEntity<String> updatePageTitle(
        @PathVariable Long userId, 
        @PathVariable Long pageId, 
        @Valid @RequestBody PageTitleUpdateRequest req
    )
    {
        var res = pageService.updatePageTitle(pageId, userId, req);
        return ResponseEntity.ok(res);
    }
}
