package sri.local.smart_notes.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.dto.SearchResponse;
import sri.local.smart_notes.repository.TagRepository;

@Service
@RequiredArgsConstructor
public class SearchService {
    private final TagRepository tagRepository;

    public Page<SearchResponse> searchPages(Long userId, String query, Pageable pageable){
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

    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("User Not Found With ID: " + userId);
        }
    }
}
