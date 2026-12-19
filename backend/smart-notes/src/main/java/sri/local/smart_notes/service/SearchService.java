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
        var results = tagRepository.searchPages(userId,query,pageable);
        return results.map(p -> new SearchResponse(p.getPageId(),p.getTitle()));
    }

    private void validateUser(Long userId){
        if(userId != -1){
            throw new UserNotFoundException("User Not Found With ID: " + userId);
        }
    }
}
