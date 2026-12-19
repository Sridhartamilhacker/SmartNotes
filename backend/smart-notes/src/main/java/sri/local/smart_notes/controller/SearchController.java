package sri.local.smart_notes.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sri.local.smart_notes.model.dto.SearchResponse;
import sri.local.smart_notes.service.SearchService;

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
        return ResponseEntity.ok(searchService.searchPages(userId,query,pageable));
    }
}
