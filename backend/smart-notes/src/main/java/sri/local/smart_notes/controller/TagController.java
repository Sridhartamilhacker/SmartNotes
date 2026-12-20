package sri.local.smart_notes.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;
import sri.local.smart_notes.model.dto.TagCreationRequest;
import sri.local.smart_notes.model.dto.TagResponse;
import sri.local.smart_notes.service.TagService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping(value = "/api/{userId}/tags" , produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
public class TagController {
    private final TagService tagService;

    @GetMapping
    public ResponseEntity<List<TagResponse>> getAllTagsByUser(@PathVariable Long userId){
        var tags = tagService.getAllTagsForUser(userId).stream()
                .map(TagResponse::fromEntity)
                .toList();
        return ResponseEntity.ok(tags);
    }
    @PostMapping
    public ResponseEntity<TagResponse> createTagForUser(@PathVariable Long userId,
                                                        @Valid @RequestBody TagCreationRequest req,
                                                        UriComponentsBuilder uriBuilder){
        var tag = tagService.createTagForUser(userId,req);
        URI location = uriBuilder.path("/api/{userId}/tags/{tagId}")
                .buildAndExpand(userId,tag.id())
                .toUri();
        return ResponseEntity.created(location).body(tag);
    }
    @DeleteMapping("/{tagId}")
    public ResponseEntity<Void> deleteTagForUser(@PathVariable Long userId, @PathVariable Long tagId){
        tagService.deleteTagForUser(userId,tagId);
        return ResponseEntity.noContent().build();
    }
}
