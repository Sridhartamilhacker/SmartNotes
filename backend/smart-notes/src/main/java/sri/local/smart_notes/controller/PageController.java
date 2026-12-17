package sri.local.smart_notes.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import org.springframework.web.util.UriComponentsBuilder;
import sri.local.smart_notes.model.dto.*;
import sri.local.smart_notes.service.BlockService;
import sri.local.smart_notes.service.PageService;

import java.net.URI;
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

    @PostMapping
    public ResponseEntity<PageResponse> createPage(@PathVariable Long userId,
                                                   @Valid @RequestBody PageCreationRequest req,
                                                   UriComponentsBuilder uriBuilder){
        var created = pageService.createPage(userId,req);
        URI location = uriBuilder.path("/api/{userId}/pages/{pageId}")
                .buildAndExpand(userId,created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @PostMapping("/{pageId}/blocks")
    public ResponseEntity<BlockResponse> createBlock(@PathVariable Long userId,
                                                     @PathVariable Long pageId,
                                                     @Valid @RequestBody BlockCreationRequest req,
                                                     UriComponentsBuilder uriBuilder){
        var savedBlock = blockService.createBlock(userId,pageId,req);
        URI location = uriBuilder.path("/api/{userId}/pages/{pageId}/blocks/{blockId}")
                .buildAndExpand(userId,pageId,savedBlock.id())
                .toUri();
        return ResponseEntity.created(location).body(savedBlock);
    }
    @PatchMapping("/{pageId}")
    public ResponseEntity<PageResponse> updatePage(
        @PathVariable Long userId, 
        @PathVariable Long pageId, 
        @Valid @RequestBody PageUpdateRequest req
    )
    {
        var res = pageService.updatePageTitle(pageId, userId, req);
        return ResponseEntity.ok(res);
    }

    @PatchMapping("/{pageId}/blocks/{blockId}")
    public ResponseEntity<BlockResponse> updateBlock(@PathVariable Long userId,
                                                     @PathVariable Long pageId,
                                                     @PathVariable Long blockId,
                                                     @Valid @RequestBody BlockUpdateRequest req){
        var savedBlock = blockService.updateBlock(userId,pageId,blockId,req);
        return ResponseEntity.ok(savedBlock);
    }
}
