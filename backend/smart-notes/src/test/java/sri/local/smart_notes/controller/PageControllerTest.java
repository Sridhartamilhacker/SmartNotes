package sri.local.smart_notes.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import sri.local.smart_notes.exception.BlockNotFoundException;
import sri.local.smart_notes.exception.InvalidPagePresetException;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.BlockType;
import sri.local.smart_notes.model.Tag;
import sri.local.smart_notes.model.dto.BlockCreationRequest;
import sri.local.smart_notes.model.dto.BlockResponse;
import sri.local.smart_notes.model.dto.BlockUpdateRequest;
import sri.local.smart_notes.model.dto.PageCreationRequest;
import sri.local.smart_notes.model.dto.PageResponse;
import sri.local.smart_notes.model.dto.PageUpdateRequest;
import sri.local.smart_notes.service.BlockService;
import sri.local.smart_notes.service.PageService;
import sri.local.smart_notes.service.TagService;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(PageController.class)
class PageControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PageService pageService;

    @MockitoBean
    private BlockService blockService;

    @MockitoBean
    private TagService tagService;

    private static PageResponse samplePage(Long id, Long parentId, String title) {
        Instant now = Instant.now();
        return new PageResponse(id, parentId, title, 0, "desc", null, now, now);
    }

    @Test
    void getAllRootPages_returnsOkWithPages() throws Exception {
        when(pageService.findAllRootPagesByUser(1L))
                .thenReturn(List.of(samplePage(10L, null, "Root Page")));

        mockMvc.perform(get("/api/1/pages"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(10))
                .andExpect(jsonPath("$[0].title").value("Root Page"));
    }

    @Test
    void getAllRootPages_returnsNotFound_whenUserMissing() throws Exception {
        when(pageService.findAllRootPagesByUser(2L))
                .thenThrow(new UserNotFoundException("The user with 2 Not Found"));

        mockMvc.perform(get("/api/2/pages"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("The user with 2 Not Found"));
    }

    @Test
    void getAllChildPages_returnsOkWithChildPages() throws Exception {
        when(pageService.findAllChildPages(1L, 10L))
                .thenReturn(List.of(samplePage(11L, 10L, "Child Page")));

        mockMvc.perform(get("/api/1/pages").param("pageId", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(11))
                .andExpect(jsonPath("$[0].parentId").value(10))
                .andExpect(jsonPath("$[0].title").value("Child Page"));
    }

    @Test
    void getAllChildPages_returnsNotFound_whenUserMissing() throws Exception {
        when(pageService.findAllChildPages(2L, 10L))
                .thenThrow(new UserNotFoundException("The user with 2 Not Found"));

        mockMvc.perform(get("/api/2/pages").param("pageId", "10"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("The user with 2 Not Found"));
    }

    @Test
    void getAllBlocksByPage_returnsOkWithBlocks() throws Exception {
        Instant now = Instant.now();
        when(blockService.findAllBlocksByPage(10L, 1L))
                .thenReturn(List.of(new BlockResponse(1L, null, BlockType.TEXT, "Hello", null, 0, now, now)));

        mockMvc.perform(get("/api/1/pages/10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].content").value("Hello"));
    }

    @Test
    void getAllBlocksByPage_returnsNotFound_whenPageMissing() throws Exception {
        when(blockService.findAllBlocksByPage(999L, 1L))
                .thenThrow(new PageNotFoundException("Page not found"));

        mockMvc.perform(get("/api/1/pages/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Page not found"));
    }

    @Test
    void createPage_returnsCreatedWithLocationAndBody() throws Exception {
        when(pageService.createPage(eq(1L), any(PageCreationRequest.class)))
                .thenReturn(samplePage(42L, null, "New Page"));

        mockMvc.perform(post("/api/1/pages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"New Page","description":"desc","sortOrder":0}
                                """))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "http://localhost/api/1/pages/42"))
                .andExpect(jsonPath("$.id").value(42))
                .andExpect(jsonPath("$.title").value("New Page"));
    }

    @Test
    void createPage_returnsBadRequest_whenTitleIsBlank() throws Exception {
        mockMvc.perform(post("/api/1/pages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"   ","description":"desc"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createPage_returnsBadRequest_whenTitleExceedsMaxLength() throws Exception {
        String longTitle = "a".repeat(256);
        mockMvc.perform(post("/api/1/pages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + longTitle + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createPage_returnsNotFound_whenParentMissing() throws Exception {
        when(pageService.createPage(eq(1L), any(PageCreationRequest.class)))
                .thenThrow(new PageNotFoundException("Parent not found"));

        mockMvc.perform(post("/api/1/pages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"parentId":404,"title":"Child"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Parent not found"));
    }

    @Test
    void updatePageTitle_returnsOkWithUpdatedPage() throws Exception {
        when(pageService.updatePage(eq(10L), eq(1L), any(PageUpdateRequest.class)))
                .thenReturn(samplePage(10L, null, "Updated Title"));

        mockMvc.perform(patch("/api/1/pages/10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Updated Title"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(10))
                .andExpect(jsonPath("$.title").value("Updated Title"));
    }

    @Test
    void updatePageTitle_returnsBadRequest_whenTitleIsBlankWhitespace() throws Exception {
        mockMvc.perform(patch("/api/1/pages/10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"   "}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void updatePageTitle_returnsBadRequest_whenTitleExceedsMaxLength() throws Exception {
        String longTitle = "a".repeat(256);
        mockMvc.perform(patch("/api/1/pages/10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + longTitle + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void updatePageTitle_returnsNotFound_whenPageMissing() throws Exception {
        when(pageService.updatePage(eq(999L), eq(1L), any(PageUpdateRequest.class)))
                .thenThrow(new PageNotFoundException("Page not found"));

        mockMvc.perform(patch("/api/1/pages/999")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Updated"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Page not found"));
    }

    @Test
    void updatePageCover_returnsOkWithUpdatedCover() throws Exception {
        Instant now = Instant.now();
        when(pageService.updatePage(eq(10L), eq(1L), any(PageUpdateRequest.class)))
                .thenReturn(new PageResponse(10L, null, "Page", 0, "desc", "preset:ocean", now, now));

        mockMvc.perform(patch("/api/1/pages/10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cover":"preset:ocean"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(10))
                .andExpect(jsonPath("$.cover").value("preset:ocean"));
    }

    @Test
    void updatePageCover_returnsBadRequest_whenPresetInvalid() throws Exception {
        when(pageService.updatePage(eq(10L), eq(1L), any(PageUpdateRequest.class)))
                .thenThrow(new InvalidPagePresetException("Cover must be a valid preset or an http/https URL: preset:unknown"));

        mockMvc.perform(patch("/api/1/pages/10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cover":"preset:unknown"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Bad Request"))
                .andExpect(jsonPath("$.detail").value("Cover must be a valid preset or an http/https URL: preset:unknown"));
    }

    @Test
    void updatePageCover_returnsBadRequest_whenCoverExceedsMaxLength() throws Exception {
        String longCover = "a".repeat(513);
        mockMvc.perform(patch("/api/1/pages/10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cover\":\"" + longCover + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createPage_returnsBadRequest_whenCoverExceedsMaxLength() throws Exception {
        String longCover = "a".repeat(513);
        mockMvc.perform(post("/api/1/pages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Page\",\"cover\":\"" + longCover + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createBlock_returnsCreatedWithLocationAndBody() throws Exception {
        Instant now = Instant.now();
        when(blockService.createBlock(eq(1L), eq(10L), any(BlockCreationRequest.class)))
                .thenReturn(new BlockResponse(50L, null, BlockType.CODE, "Hello", Map.of("language", "java"), 0, now, now));

        mockMvc.perform(post("/api/1/pages/10/blocks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"type":"CODE","content":"Hello","properties":{"language":"java"},"sortOrder":0}
                                """))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "http://localhost/api/1/pages/10/blocks/50"))
                .andExpect(jsonPath("$.id").value(50))
                .andExpect(jsonPath("$.content").value("Hello"))
                .andExpect(jsonPath("$.properties.language").value("java"));
    }

    @Test
    void createBlock_returnsBadRequest_whenContentIsBlank() throws Exception {
        mockMvc.perform(post("/api/1/pages/10/blocks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"type":"TEXT","content":"   "}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createBlock_returnsBadRequest_whenTypeIsMissing() throws Exception {
        mockMvc.perform(post("/api/1/pages/10/blocks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"Hello"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createBlock_returnsNotFound_whenParentMissing() throws Exception {
        when(blockService.createBlock(eq(1L), eq(10L), any(BlockCreationRequest.class)))
                .thenThrow(new BlockNotFoundException("Block not found"));

        mockMvc.perform(post("/api/1/pages/10/blocks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"parentId":404,"type":"TEXT","content":"Hello"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Block not found"));
    }

    @Test
    void updateBlock_returnsOkWithUpdatedBlock() throws Exception {
        Instant now = Instant.now();
        when(blockService.updateBlock(eq(1L), eq(10L), eq(50L), any(BlockUpdateRequest.class)))
                .thenReturn(new BlockResponse(50L, null, BlockType.H1, "Updated", Map.of("checked", true), 1, now, now));

        mockMvc.perform(patch("/api/1/pages/10/blocks/50")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"type":"H1","content":"Updated","properties":{"checked":true},"sortOrder":1}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(50))
                .andExpect(jsonPath("$.type").value("H1"))
                .andExpect(jsonPath("$.content").value("Updated"))
                .andExpect(jsonPath("$.properties.checked").value(true));
    }

    @Test
    void updateBlock_returnsNotFound_whenBlockMissing() throws Exception {
        when(blockService.updateBlock(eq(1L), eq(10L), eq(404L), any(BlockUpdateRequest.class)))
                .thenThrow(new BlockNotFoundException("Block not found"));

        mockMvc.perform(patch("/api/1/pages/10/blocks/404")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"content":"Updated"}
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Block not found"));
    }

    @Test
    void softDeletePage_returnsNoContent_whenDeleted() throws Exception {
        when(pageService.softDeletePage(1L, 10L)).thenReturn(1);

        mockMvc.perform(delete("/api/1/pages/10"))
                .andExpect(status().isNoContent());
    }

    @Test
    void softDeletePage_returnsInternalServerError_whenDeletionFails() throws Exception {
        when(pageService.softDeletePage(1L, 10L)).thenReturn(-1);

        mockMvc.perform(delete("/api/1/pages/10"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.detail").value("An unexpected error occurred"));
    }

    @Test
    void softDeletePage_returnsNotFound_whenUserMissing() throws Exception {
        when(pageService.softDeletePage(2L, 10L))
                .thenThrow(new UserNotFoundException("The user with 2 Not Found"));

        mockMvc.perform(delete("/api/2/pages/10"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("The user with 2 Not Found"));
    }

    @Test
    void softDeleteBlocks_returnsNoContent_whenDeleted() throws Exception {
        when(blockService.deleteBlocks(1L, 10L, 50L)).thenReturn(1);

        mockMvc.perform(delete("/api/1/pages/10/blocks/50"))
                .andExpect(status().isNoContent());
    }

    @Test
    void softDeleteBlocks_returnsInternalServerError_whenDeletionFails() throws Exception {
        when(blockService.deleteBlocks(1L, 10L, 50L)).thenReturn(-1);

        mockMvc.perform(delete("/api/1/pages/10/blocks/50"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.detail").value("An unexpected error occurred"));
    }

    @Test
    void softDeleteBlocks_returnsNotFound_whenPageMissing() throws Exception {
        when(blockService.deleteBlocks(1L, 999L, 50L))
                .thenThrow(new PageNotFoundException("The page with page id : 999 not found"));

        mockMvc.perform(delete("/api/1/pages/999/blocks/50"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("The page with page id : 999 not found"));
    }

    @Test
    void getAllTagsByPage_returnsOkWithTags() throws Exception {
        Tag tag = new Tag();
        tag.setId(3L);
        tag.setUserId(1L);
        tag.setName("java");
        when(tagService.getAllTagsForPage(1L, 10L)).thenReturn(List.of(tag));

        mockMvc.perform(get("/api/1/pages/10/tags"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(3))
                .andExpect(jsonPath("$[0].name").value("java"));
    }

    @Test
    void deleteTagForPage_returnsNoContent_whenDetached() throws Exception {
        when(tagService.deleteTagForPage(1L, 10L, 3L)).thenReturn(1);

        mockMvc.perform(delete("/api/1/pages/10/tags/3"))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteTagForPage_returnsNotFound_whenTagNotAttached() throws Exception {
        when(tagService.deleteTagForPage(1L, 10L, 99L)).thenReturn(0);

        mockMvc.perform(delete("/api/1/pages/10/tags/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("The Tag with Id: 99 Not Found"));
    }
}
