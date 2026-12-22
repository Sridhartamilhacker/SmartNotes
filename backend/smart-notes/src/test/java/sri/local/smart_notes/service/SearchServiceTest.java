package sri.local.smart_notes.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.dto.SearchResponse;
import sri.local.smart_notes.projection.SearchProjection;
import sri.local.smart_notes.repository.TagRepository;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SearchServiceTest {

    @Mock
    private TagRepository tagRepository;

    @InjectMocks
    private SearchService searchService;

    private static SearchProjection projection(Long pageId, String title) {
        SearchProjection proj = mock(SearchProjection.class);
        when(proj.getPageId()).thenReturn(pageId);
        when(proj.getTitle()).thenReturn(title);
        return proj;
    }

    @Test
    void searchPages_returnsMappedPage_whenUserIsValid() {
        Pageable pageable = PageRequest.of(0, 20);
        Page<SearchProjection> projections = new PageImpl<>(
                List.of(projection(10L, "Java Notes"), projection(12L, "Spring Boot")),
                pageable,
                2
        );
        when(tagRepository.searchPages(1L, "java", pageable)).thenReturn(projections);

        Page<SearchResponse> result = searchService.searchPagesByTag(1L, "java", pageable);

        assertThat(result.getTotalElements()).isEqualTo(2);
        assertThat(result.getContent()).containsExactly(
                new SearchResponse(10L, "Java Notes"),
                new SearchResponse(12L, "Spring Boot")
        );
        verify(tagRepository).searchPages(1L, "java", pageable);
    }

    @Test
    void searchPages_returnsEmptyPage_whenNoTagsMatch() {
        Pageable pageable = PageRequest.of(0, 20);
        when(tagRepository.searchPages(1L, "nonexistent", pageable))
                .thenReturn(Page.empty(pageable));

        Page<SearchResponse> result = searchService.searchPagesByTag(1L, "nonexistent", pageable);

        assertThat(result.getContent()).isEmpty();
        assertThat(result.getTotalElements()).isZero();
        verify(tagRepository).searchPages(1L, "nonexistent", pageable);
    }

    @Test
    void searchPages_returnsEmptyPage_whenQueryIsBlank() {
        Pageable pageable = PageRequest.of(0, 20);

        Page<SearchResponse> result = searchService.searchPagesByTag(1L, "   ", pageable);

        assertThat(result.getContent()).isEmpty();
        verify(tagRepository, never()).searchPages(any(), any(), any());
    }

    @Test
    void searchPages_escapesLikeWildcardsBeforeQuerying() {
        Pageable pageable = PageRequest.of(0, 20);
        when(tagRepository.searchPages(1L, "100\\%\\_a\\\\b", pageable)).thenReturn(Page.empty(pageable));

        Page<SearchResponse> result = searchService.searchPagesByTag(1L, " 100%_a\\b ", pageable);

        assertThat(result.getContent()).isEmpty();
        verify(tagRepository).searchPages(1L, "100\\%\\_a\\\\b", pageable);
    }

    @Test
    void searchPages_throwsUserNotFound_whenUserIsInvalid() {
        Pageable pageable = PageRequest.of(0, 20);

        assertThatThrownBy(() -> searchService.searchPagesByTag(2L, "java", pageable))
                .isInstanceOf(UserNotFoundException.class)
                .hasMessageContaining("2");

        verify(tagRepository, never()).searchPages(any(), any(), any());
    }
}
