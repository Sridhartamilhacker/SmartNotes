package sri.local.smart_notes.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.dto.PageSearchResponse;
import sri.local.smart_notes.model.dto.SearchResponse;
import sri.local.smart_notes.repository.PageRepository;
import sri.local.smart_notes.repository.TagRepository;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SearchService {
    private final TagRepository tagRepository;
    private final PageRepository pageRepository;

    public Page<SearchResponse> searchPagesByTag(Long userId, String query, Pageable pageable){
        validateUser(userId);
        if (query == null || query.isBlank()) {
            return Page.empty(pageable);
        }
        String escaped = query.trim()
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        var results = tagRepository.searchPages(userId, escaped, pageable);
        return results.map(p -> new SearchResponse(p.getPageId(), p.getTitle()));
    }
    public List<PageSearchResponse> searchPages(Long userId, String query, int limit){
        validateUser(userId);
        String filtered = toBooleanQuery(query);
        if(filtered.isEmpty()) return List.of();
        var pages = pageRepository.searchPages(userId, filtered, limit);
        return pages.stream().map(p ->
                new PageSearchResponse(
                        p.getPageId(),
                        p.getTitle(),
                        p.getBlockId(),
                        p.getMatchType(),
                        p.getSnippet(),
                        p.getScore())).toList();
    }

    private String toBooleanQuery(String rawQuery) {
        if (rawQuery == null || rawQuery.isBlank()) {
            return "";
        }

        String cleaned = rawQuery
                .replaceAll("[+\\-@<>()~*\"\\\\]", " ") // MariaDB operators -> space
                .trim();

        if (cleaned.isEmpty()) {
            return "";
        }

        return Arrays.stream(cleaned.split("\\s+"))
                .filter(token -> !token.isBlank())
                .map(token -> "+" + token + "*")
                .collect(Collectors.joining(" "));
    }

    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("User Not Found With ID: " + userId);
        }
    }
}
