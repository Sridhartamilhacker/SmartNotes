package sri.local.smart_notes.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sri.local.smart_notes.model.dto.PageSearchResponse;
import sri.local.smart_notes.model.dto.SearchResponse;
import sri.local.smart_notes.service.SearchService;

import java.util.List;

@RestController
@RequestMapping(value = "/api/{userId}/search/", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
public class SearchController {
    private final SearchService searchService;

    @GetMapping
    public ResponseEntity<Page<SearchResponse>> searchTag( @PathVariable Long userId,
                                                           @RequestParam("query") String query,
                                                           @RequestParam(defaultValue = "0") int page,
                                                           @RequestParam(defaultValue = "20") int size){
        int safePage = Math.max(page,0);
        int safeSize = Math.clamp(size, 1, 50);

        Pageable pageable = PageRequest.of(safePage,safeSize);
        return ResponseEntity.ok(searchService.searchPagesByTag(userId,query,pageable));
    }
    @GetMapping("keyword")
    public ResponseEntity<List<PageSearchResponse>> searchPage(@PathVariable Long userId,
                                                               @RequestParam("query") String query,
                                                               @RequestParam("mode") String mode,
                                                               @RequestParam(value = "limit",defaultValue = "10") int limit){
        int safeLimit = Math.clamp(limit,10,20);
        var pages = searchService.searchPages(userId, query, safeLimit);
        return ResponseEntity.ok(pages);
    }
}
