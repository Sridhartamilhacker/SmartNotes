package sri.local.smart_notes.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import sri.local.smart_notes.exception.InvalidPagePresetException;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.model.dto.PageCreationRequest;
import sri.local.smart_notes.model.dto.PageResponse;
import sri.local.smart_notes.model.dto.PageUpdateRequest;
import sri.local.smart_notes.model.dto.TrashViewResponse;
import sri.local.smart_notes.projection.TrashViewProjection;
import sri.local.smart_notes.repository.PageRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PageServiceTest {

    @Mock
    private PageRepository pageRepo;

    @Mock
    private TagService tagService;

    @InjectMocks
    private PageService pageService;

    private static Page samplePageEntity(Long id, Long userId, Long parentId, String title) {
        Page page = new Page();
        page.setId(id);
        page.setUserId(userId);
        page.setParentId(parentId);
        page.setTitle(title);
        page.setDescription("Original description");
        page.setSortOrder(1);
        page.setDeleted(false);
        return page;
    }

    @Test
    void findAllRootPagesByUser_returnsPages_whenUserIsValid() {
        Page root = samplePageEntity(10L, 1L, null, "Root Note");
        when(pageRepo.findRootPagesByUser(1L))
                .thenReturn(List.of(PageResponse.fromEntity(root)));

        List<PageResponse> actual = pageService.findAllRootPagesByUser(1L);

        assertThat(actual).hasSize(1);
        assertThat(actual.getFirst().id()).isEqualTo(10L);
        assertThat(actual.getFirst().title()).isEqualTo("Root Note");
        verify(pageRepo).findRootPagesByUser(1L);
    }

    @Test
    void findAllRootPagesByUser_throwsUserNotFound_whenUserIsInvalid() {
        assertThatThrownBy(() -> pageService.findAllRootPagesByUser(2L))
                .isInstanceOf(UserNotFoundException.class)
                .hasMessageContaining("2");

        verify(pageRepo, never()).findRootPagesByUser(any());
    }

    @Test
    void findAllChildPages_returnsChildPages_whenParentExists() {
        Page child = samplePageEntity(11L, 1L, 10L, "Child Note");
        when(pageRepo.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(pageRepo.findAllChildPages(1L, 10L))
                .thenReturn(List.of(PageResponse.fromEntity(child)));

        List<PageResponse> actual = pageService.findAllChildPages(1L, 10L);

        assertThat(actual).hasSize(1);
        assertThat(actual.getFirst().id()).isEqualTo(11L);
        assertThat(actual.getFirst().parentId()).isEqualTo(10L);
        verify(pageRepo).findAllChildPages(1L, 10L);
    }

    @Test
    void findAllChildPages_throwsPageNotFound_whenParentDoesNotExist() {
        when(pageRepo.existsByIdAndUserIdAndIsDeletedFalse(404L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> pageService.findAllChildPages(1L, 404L))
                .isInstanceOf(PageNotFoundException.class)
                .hasMessageContaining("404");

        verify(pageRepo, never()).findAllChildPages(any(), any());
    }

    @Test
    void findAllChildPages_throwsUserNotFound_whenUserIsInvalid() {
        assertThatThrownBy(() -> pageService.findAllChildPages(99L, 10L))
                .isInstanceOf(UserNotFoundException.class)
                .hasMessageContaining("99");

        verify(pageRepo, never()).findAllChildPages(any(), any());
    }

    @Test
    void updatePageTitle_updatesAllProvidedFieldsAndAttachesTags_whenPageExists() {
        Page existing = samplePageEntity(10L, 1L, null, "Old Title");
        when(pageRepo.findByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(Optional.of(existing));

        PageUpdateRequest req = new PageUpdateRequest("  New Title  ", "New description", null, 5, Set.of(7L));
        PageResponse response = pageService.updatePage(10L, 1L, req);

        assertThat(response.title()).isEqualTo("New Title");
        assertThat(response.description()).isEqualTo("New description");
        assertThat(response.sortOrder()).isEqualTo(5);
        verify(tagService).createTagForPage(1L, 7L, 10L);
        verify(pageRepo).save(existing);
    }

    @Test
    void updatePageTitle_updatesOnlyNonNullFields_whenPartialRequest() {
        Page existing = samplePageEntity(10L, 1L, null, "Existing Title");
        when(pageRepo.findByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(Optional.of(existing));

        PageUpdateRequest req = new PageUpdateRequest(null, "Updated description", null, null, null);
        PageResponse response = pageService.updatePage(10L, 1L, req);

        assertThat(response.title()).isEqualTo("Existing Title");
        assertThat(response.description()).isEqualTo("Updated description");
        assertThat(response.sortOrder()).isEqualTo(1);
        verify(tagService, never()).createTagForPage(any(), any(), any());
        verify(pageRepo).save(existing);
    }

    @Test
    void updatePageTitle_throwsUserNotFound_whenUserIsInvalid() {
        PageUpdateRequest req = new PageUpdateRequest("Title", null, null, null, null);

        assertThatThrownBy(() -> pageService.updatePage(10L, 2L, req))
                .isInstanceOf(UserNotFoundException.class);

        verify(pageRepo, never()).findByIdAndUserIdAndIsDeletedFalse(any(), any());
        verify(pageRepo, never()).save(any());
    }

    @Test
    void updatePageTitle_throwsPageNotFound_whenPageDoesNotExist() {
        when(pageRepo.findByIdAndUserIdAndIsDeletedFalse(999L, 1L)).thenReturn(Optional.empty());
        PageUpdateRequest req = new PageUpdateRequest("Title", null, null, null, null);

        assertThatThrownBy(() -> pageService.updatePage(999L, 1L, req))
                .isInstanceOf(PageNotFoundException.class)
                .hasMessageContaining("999");

        verify(pageRepo, never()).save(any());
    }

    @Test
    void updatePage_preservesExistingCover_whenCoverIsNull() {
        Page existing = samplePageEntity(10L, 1L, null, "Page");
        existing.setCover("preset:midnight");
        when(pageRepo.findByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(Optional.of(existing));

        PageUpdateRequest req = new PageUpdateRequest(null, "Updated desc", null, null, null);
        PageResponse response = pageService.updatePage(10L, 1L, req);

        assertThat(existing.getCover()).isEqualTo("preset:midnight");
        assertThat(response.cover()).isEqualTo("preset:midnight");
        verify(pageRepo).save(existing);
    }

    @Test
    void updatePage_clearsExistingCover_whenCoverIsBlank() {
        Page existing = samplePageEntity(10L, 1L, null, "Page");
        existing.setCover("preset:midnight");
        when(pageRepo.findByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(Optional.of(existing));

        PageUpdateRequest req = new PageUpdateRequest(null, null, "   ", null, null);
        PageResponse response = pageService.updatePage(10L, 1L, req);

        assertThat(existing.getCover()).isNull();
        assertThat(response.cover()).isNull();
        verify(pageRepo).save(existing);
    }

    @Test
    void updatePage_trimsAndSavesCover_whenPresetIsValid() {
        Page existing = samplePageEntity(10L, 1L, null, "Page");
        when(pageRepo.findByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(Optional.of(existing));

        PageUpdateRequest req = new PageUpdateRequest(null, null, "  preset:ocean  ", null, null);
        PageResponse response = pageService.updatePage(10L, 1L, req);

        assertThat(existing.getCover()).isEqualTo("preset:ocean");
        assertThat(response.cover()).isEqualTo("preset:ocean");
        verify(pageRepo).save(existing);
    }

    @Test
    void updatePage_throwsInvalidPagePreset_whenCoverIsInvalid() {
        Page existing = samplePageEntity(10L, 1L, null, "Page");
        when(pageRepo.findByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(Optional.of(existing));

        PageUpdateRequest req = new PageUpdateRequest(null, null, "preset:unknown", null, null);

        assertThatThrownBy(() -> pageService.updatePage(10L, 1L, req))
                .isInstanceOf(InvalidPagePresetException.class);

        verify(pageRepo, never()).save(any());
    }

    @Test
    void createPage_createsRootPage_whenParentIdIsNull() {
        PageCreationRequest req = new PageCreationRequest(null, "  My Root Page  ", "Desc", null, 2);
        Page saved = samplePageEntity(100L, 1L, null, "My Root Page");
        saved.setDescription("Desc");
        saved.setSortOrder(2);
        when(pageRepo.save(any(Page.class))).thenReturn(saved);

        PageResponse response = pageService.createPage(1L, req);

        assertThat(response.id()).isEqualTo(100L);
        assertThat(response.title()).isEqualTo("My Root Page");
        assertThat(response.parentId()).isNull();
        verify(pageRepo, never()).existsByIdAndUserIdAndIsDeletedFalse(any(), any());
        verify(pageRepo).save(any(Page.class));
    }

    @Test
    void createPage_createsChildPage_whenParentExists() {
        PageCreationRequest req = new PageCreationRequest(10L, "Child Page", null, null, 0);
        Page saved = samplePageEntity(101L, 1L, 10L, "Child Page");
        when(pageRepo.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(pageRepo.save(any(Page.class))).thenReturn(saved);

        PageResponse response = pageService.createPage(1L, req);

        assertThat(response.id()).isEqualTo(101L);
        assertThat(response.parentId()).isEqualTo(10L);
        verify(pageRepo).existsByIdAndUserIdAndIsDeletedFalse(10L, 1L);
        verify(pageRepo).save(any(Page.class));
    }

    @Test
    void createPage_throwsUserNotFound_whenUserIsInvalid() {
        PageCreationRequest req = new PageCreationRequest(null, "Page", null, null, 0);

        assertThatThrownBy(() -> pageService.createPage(2L, req))
                .isInstanceOf(UserNotFoundException.class);

        verify(pageRepo, never()).save(any());
    }

    @Test
    void createPage_throwsPageNotFound_whenParentDoesNotExist() {
        PageCreationRequest req = new PageCreationRequest(404L, "Orphan Page", null, null, 0);
        when(pageRepo.existsByIdAndUserIdAndIsDeletedFalse(404L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> pageService.createPage(1L, req))
                .isInstanceOf(PageNotFoundException.class)
                .hasMessageContaining("404");

        verify(pageRepo, never()).save(any());
    }

    @Test
    void createPage_storesNullCover_whenCoverIsNull() {
        PageCreationRequest req = new PageCreationRequest(null, "Page", null, null, 0);
        when(pageRepo.save(any(Page.class))).thenAnswer(inv -> inv.getArgument(0));

        PageResponse response = pageService.createPage(1L, req);

        ArgumentCaptor<Page> captor = ArgumentCaptor.forClass(Page.class);
        verify(pageRepo).save(captor.capture());
        assertThat(captor.getValue().getCover()).isNull();
        assertThat(response.cover()).isNull();
    }

    @Test
    void createPage_normalizesBlankCoverToNull() {
        PageCreationRequest req = new PageCreationRequest(null, "Page", null, "   ", 0);
        when(pageRepo.save(any(Page.class))).thenAnswer(inv -> inv.getArgument(0));

        PageResponse response = pageService.createPage(1L, req);

        ArgumentCaptor<Page> captor = ArgumentCaptor.forClass(Page.class);
        verify(pageRepo).save(captor.capture());
        assertThat(captor.getValue().getCover()).isNull();
        assertThat(response.cover()).isNull();
    }

    @Test
    void createPage_trimsAndPersistsValidPresetCover() {
        PageCreationRequest req = new PageCreationRequest(null, "Page", null, "  preset:ocean  ", 0);
        when(pageRepo.save(any(Page.class))).thenAnswer(inv -> inv.getArgument(0));

        PageResponse response = pageService.createPage(1L, req);

        ArgumentCaptor<Page> captor = ArgumentCaptor.forClass(Page.class);
        verify(pageRepo).save(captor.capture());
        assertThat(captor.getValue().getCover()).isEqualTo("preset:ocean");
        assertThat(response.cover()).isEqualTo("preset:ocean");
    }

    @Test
    void createPage_persistsValidHttpsCoverUrl() {
        String url = "https://images.example.com/bg.png";
        PageCreationRequest req = new PageCreationRequest(null, "Page", null, url, 0);
        when(pageRepo.save(any(Page.class))).thenAnswer(inv -> inv.getArgument(0));

        PageResponse response = pageService.createPage(1L, req);

        ArgumentCaptor<Page> captor = ArgumentCaptor.forClass(Page.class);
        verify(pageRepo).save(captor.capture());
        assertThat(captor.getValue().getCover()).isEqualTo(url);
        assertThat(response.cover()).isEqualTo(url);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "preset:unknown",
            "javascript:alert('http')",
            "data:text/html,http",
            "https://",
            "ftp://example.com/bg.png",
            "https://bad host.com/a.png"
    })
    void createPage_throwsInvalidPagePreset_whenCoverIsInvalidOrUnsafe(String cover) {
        PageCreationRequest req = new PageCreationRequest(null, "Page", null, cover, 0);

        assertThatThrownBy(() -> pageService.createPage(1L, req))
                .isInstanceOf(InvalidPagePresetException.class);

        verify(pageRepo, never()).save(any());
    }

    @Test
    void softDeletePage_returnsOne_whenPageAndChildrenDeleted() {
        List<Long> pageIds = List.of(10L, 11L, 12L);
        when(pageRepo.findChildPageIds(1L, 10L)).thenReturn(pageIds);
        when(pageRepo.softDeleteByPageIds(eq(1L), eq(pageIds), any(Instant.class))).thenReturn(3);

        int result = pageService.softDeletePage(1L, 10L);

        assertThat(result).isEqualTo(1);
        verify(pageRepo).findChildPageIds(1L, 10L);
        verify(pageRepo).softDeleteByPageIds(eq(1L), eq(pageIds), any(Instant.class));
    }

    @Test
    void softDeletePage_throwsPageNotFound_whenNoActivePagesFound() {
        when(pageRepo.findChildPageIds(1L, 999L)).thenReturn(List.of());

        assertThatThrownBy(() -> pageService.softDeletePage(1L, 999L))
                .isInstanceOf(PageNotFoundException.class)
                .hasMessageContaining("999");

        verify(pageRepo, never()).softDeleteByPageIds(any(), any(), any());
    }

    @Test
    void softDeletePage_returnsMinusOne_whenAffectedRowCountMismatches() {
        List<Long> pageIds = List.of(10L, 11L);
        when(pageRepo.findChildPageIds(1L, 10L)).thenReturn(pageIds);
        when(pageRepo.softDeleteByPageIds(eq(1L), eq(pageIds), any(Instant.class))).thenReturn(1);

        int result = pageService.softDeletePage(1L, 10L);

        assertThat(result).isEqualTo(-1);
    }

    @Test
    void softDeletePage_throwsUserNotFound_whenUserIsInvalid() {
        assertThatThrownBy(() -> pageService.softDeletePage(2L, 10L))
                .isInstanceOf(UserNotFoundException.class);

        verify(pageRepo, never()).findChildPageIds(any(), any());
        verify(pageRepo, never()).softDeleteByPageIds(any(), any(), any());
    }

    @Test
    void getAllDeletedPages_mapsProjectionsToTrashViewResponses() {
        Pageable pageable = PageRequest.of(0, 20);
        Instant deletedAt = Instant.parse("2026-12-21T08:00:00Z");
        TrashViewProjection projection = new TrashViewProjection() {
            @Override
            public Long getId() {
                return 42L;
            }

            @Override
            public Long getParentId() {
                return 10L;
            }

            @Override
            public String getTitle() {
                return "Deleted Subpage";
            }

            @Override
            public Instant getDeletedAt() {
                return deletedAt;
            }
        };
        when(pageRepo.findAllDeletedPages(1L, pageable))
                .thenReturn(new PageImpl<>(List.of(projection), pageable, 1));

        org.springframework.data.domain.Page<TrashViewResponse> result =
                pageService.getAllDeletedPages(1L, pageable);

        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().getFirst())
                .isEqualTo(new TrashViewResponse(42L, 10L, "Deleted Subpage", deletedAt));
        verify(pageRepo).findAllDeletedPages(1L, pageable);
    }

    @Test
    void getAllDeletedPages_throwsUserNotFound_whenUserIsInvalid() {
        Pageable pageable = PageRequest.of(0, 20);

        assertThatThrownBy(() -> pageService.getAllDeletedPages(2L, pageable))
                .isInstanceOf(UserNotFoundException.class)
                .hasMessageContaining("2");

        verify(pageRepo, never()).findAllDeletedPages(any(), any());
    }
}
