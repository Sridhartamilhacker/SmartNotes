package sri.local.smart_notes.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import org.springframework.web.util.UriComponentsBuilder;
import sri.local.smart_notes.exception.TagNotFoundException;
import sri.local.smart_notes.model.dto.*;
import sri.local.smart_notes.service.BlockService;
import sri.local.smart_notes.service.PageService;
import sri.local.smart_notes.service.TagService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping(value = "/api/{userId}/pages", produces = "application/json")
@RequiredArgsConstructor
public class PageController {
    private final PageService pageService;
    private final BlockService blockService;
    private final TagService tagService;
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
    public ResponseEntity<List<BlockResponse>> getAllBlocksByPage(@PathVariable Long userId,@PathVariable Long pageId){
        var blocks = blockService.findAllBlocksByPage(pageId,userId);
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

    @DeleteMapping("/{pageId}")
    public ResponseEntity<Void> softDeletePage(@PathVariable Long userId, @PathVariable Long pageId){
        int rowsAffected = pageService.softDeletePage(userId,pageId);
        if(rowsAffected == -1){
            throw new RuntimeException("Page deletion failed");
        }
        return ResponseEntity.noContent().build();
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


    @PatchMapping("/{pageId}/blocks/{blockId}")
    public ResponseEntity<BlockResponse> updateBlock(@PathVariable Long userId,
                                                     @PathVariable Long pageId,
                                                     @PathVariable Long blockId,
                                                     @Valid @RequestBody BlockUpdateRequest req){
        var savedBlock = blockService.updateBlock(userId,pageId,blockId,req);
        return ResponseEntity.ok(savedBlock);
    }
    @DeleteMapping("/{pageId}/blocks/{blockId}")
    public ResponseEntity<Void> softDeleteBlocks(@PathVariable Long userId,
                                                 @PathVariable Long pageId,
                                                 @PathVariable Long blockId){

        int rowsAffected = blockService.deleteBlocks(userId, pageId, blockId);
        if(rowsAffected == -1){
            throw new RuntimeException("Block deletion failed");
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{pageId}/tags")
    public ResponseEntity<List<TagResponse>> getAllTagsByPage(@PathVariable Long userId,
                                                              @PathVariable Long pageId
    ){
        var tags = tagService.getAllTagsForPage(userId,pageId).stream().map(TagResponse::fromEntity).toList();
        return ResponseEntity.ok(tags);
    }
    @DeleteMapping("/{pageId}/tags/{tagId}")
    public ResponseEntity<Void> deleteTagForPage(@PathVariable Long userId,
                                                 @PathVariable Long pageId,
                                                 @PathVariable Long tagId){
       int affectedRow =  tagService.deleteTagForPage(userId, pageId, tagId);
       if(affectedRow == 0){
           throw new TagNotFoundException("The Tag with Id: " + tagId + " Not Found");
       }
        return ResponseEntity.noContent().build();
    }
}
