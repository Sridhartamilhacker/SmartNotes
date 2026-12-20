package sri.local.smart_notes.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.TagNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.Tag;
import sri.local.smart_notes.model.dto.TagCreationRequest;
import sri.local.smart_notes.model.dto.TagResponse;
import sri.local.smart_notes.repository.PageRepository;
import sri.local.smart_notes.repository.TagRepository;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TagServiceTest {

    @Mock
    private TagRepository tagRepo;

    @Mock
    private PageRepository pageRepository;

    @InjectMocks
    private TagService tagService;

    private static Tag sampleTag(Long id, Long userId, String name) {
        Tag tag = new Tag();
        tag.setId(id);
        tag.setUserId(userId);
        tag.setName(name);
        return tag;
    }

    @Test
    void getAllTagsForPage_returnsTags_whenUserAndPageValid() {
        List<Tag> expected = List.of(sampleTag(1L, 1L, "java"));
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(tagRepo.findByUserIdAndPageIdOrderByName(1L, 10L)).thenReturn(expected);

        assertThat(tagService.getAllTagsForPage(1L, 10L)).isEqualTo(expected);
    }

    @Test
    void getAllTagsForPage_throwsPageNotFound_whenPageMissing() {
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(999L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> tagService.getAllTagsForPage(1L, 999L))
                .isInstanceOf(PageNotFoundException.class);
        verify(tagRepo, never()).findByUserIdAndPageIdOrderByName(any(), any());
    }

    @Test
    void getAllTagsForUser_returnsOrderedTags() {
        List<Tag> expected = List.of(sampleTag(1L, 1L, "alpha"), sampleTag(2L, 1L, "beta"));
        when(tagRepo.findAllByUserIdOrderByName(1L)).thenReturn(expected);

        assertThat(tagService.getAllTagsForUser(1L)).isEqualTo(expected);
    }

    @Test
    void createTagForUser_trimsAndSavesTag() {
        Tag saved = sampleTag(5L, 1L, "spring");
        when(tagRepo.save(any(Tag.class))).thenReturn(saved);

        TagResponse response = tagService.createTagForUser(1L, new TagCreationRequest("  spring  "));

        assertThat(response).isEqualTo(new TagResponse(5L, "spring"));
        verify(tagRepo).save(any(Tag.class));
    }

    @Test
    void createTagForPage_checksTagOwnershipAndSaves() {
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(tagRepo.existsByIdAndUserId(5L, 1L)).thenReturn(true);

        tagService.createTagForPage(1L, 5L, 10L);

        verify(tagRepo).existsByIdAndUserId(5L, 1L);
        verify(tagRepo).saveTagForPage(5L, 10L);
    }

    @Test
    void createTagForPage_throwsTagNotFound_whenTagNotOwnedByUser() {
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(tagRepo.existsByIdAndUserId(99L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> tagService.createTagForPage(1L, 99L, 10L))
                .isInstanceOf(TagNotFoundException.class);
        verify(tagRepo, never()).saveTagForPage(any(), any());
    }

    @Test
    void deleteTagForUser_deletesOwnedTag() {
        when(tagRepo.existsByIdAndUserId(5L, 1L)).thenReturn(true);

        tagService.deleteTagForUser(1L, 5L);

        verify(tagRepo).deleteByIdAndUserId(5L, 1L);
    }

    @Test
    void deleteTagForUser_throwsTagNotFound_whenMissing() {
        when(tagRepo.existsByIdAndUserId(99L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> tagService.deleteTagForUser(1L, 99L))
                .isInstanceOf(TagNotFoundException.class);
        verify(tagRepo, never()).deleteByIdAndUserId(any(), any());
    }

    @Test
    void deleteTagForPage_throwsUserNotFound_whenInvalidUser() {
        assertThatThrownBy(() -> tagService.deleteTagForPage(2L, 10L, 5L))
                .isInstanceOf(UserNotFoundException.class);
        verify(tagRepo, never()).deletedByPageId(any(), any());
    }
}
