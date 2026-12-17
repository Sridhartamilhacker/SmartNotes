package sri.local.smart_notes.controller;

import jakarta.servlet.ServletException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import sri.local.smart_notes.exception.BlockNotFoundException;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.BlockType;
import sri.local.smart_notes.model.dto.BlockCreationRequest;
import sri.local.smart_notes.model.dto.BlockResponse;
import sri.local.smart_notes.model.dto.BlockUpdateRequest;
import sri.local.smart_notes.model.dto.PageCreationRequest;
import sri.local.smart_notes.model.dto.PageResponse;
import sri.local.smart_notes.model.dto.PageUpdateRequest;
import sri.local.smart_notes.service.BlockService;
import sri.local.smart_notes.service.PageService;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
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

    private static PageResponse samplePage(Long id, Long parentId, String title) {
        Instant now = Instant.now();
        return new PageResponse(id, parentId, title, 0, "desc", now, now);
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
    void getAllRootPages_propagatesUserNotFoundException() {
        when(pageService.findAllRootPagesByUser(2L))
                .thenThrow(new UserNotFoundException("The user with 2 Not Found"));

        assertThatThrownBy(() -> mockMvc.perform(get("/api/2/pages")))
                .isInstanceOf(ServletException.class)
                .hasCauseInstanceOf(UserNotFoundException.class);
    }

    @Test
    void getAllChildPages_returnsOkWithChildPages() throws Exception {
        when(pageService.findAllChildPages(1L, 10L))
                .thenReturn(List.of(samplePage(11L, 10L, "Child Page")));

        mockMvc.perform(get("/api/1/pages").param("pageId", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(11))
                .andExpect(jsonPath("$[0].parent_id").value(10))
                .andExpect(jsonPath("$[0].title").value("Child Page"));
    }

    @Test
    void getAllChildPages_propagatesUserNotFoundException() {
        when(pageService.findAllChildPages(2L, 10L))
                .thenThrow(new UserNotFoundException("The user with 2 Not Found"));

        assertThatThrownBy(() -> mockMvc.perform(get("/api/2/pages").param("pageId", "10")))
                .isInstanceOf(ServletException.class)
                .hasCauseInstanceOf(UserNotFoundException.class);
    }

    @Test
    void getAllBlocksByPage_returnsOkWithBlocks() throws Exception {
        Instant now = Instant.now();
        when(blockService.findAllBlocksByPage(10L))
                .thenReturn(List.of(new BlockResponse(1L, null, BlockType.TEXT, "Hello", 0, now, now)));

        mockMvc.perform(get("/api/1/pages/10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].content").value("Hello"));
    }

    @Test
    void getAllBlocksByPage_propagatesPageNotFoundException() {
        when(blockService.findAllBlocksByPage(999L))
                .thenThrow(new PageNotFoundException("Page not found"));

        assertThatThrownBy(() -> mockMvc.perform(get("/api/1/pages/999")))
                .isInstanceOf(ServletException.class)
                .hasCauseInstanceOf(PageNotFoundException.class);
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
    void createPage_propagatesPageNotFoundException_whenParentMissing() {
        when(pageService.createPage(eq(1L), any(PageCreationRequest.class)))
                .thenThrow(new PageNotFoundException("Parent not found"));

        assertThatThrownBy(() -> mockMvc.perform(post("/api/1/pages")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"parentId":404,"title":"Child"}
                        """)))
                .isInstanceOf(ServletException.class)
                .hasCauseInstanceOf(PageNotFoundException.class);
    }

    @Test
    void updatePageTitle_returnsOkWithUpdatedPage() throws Exception {
        when(pageService.updatePageTitle(eq(10L), eq(1L), any(PageUpdateRequest.class)))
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
    void updatePageTitle_propagatesPageNotFoundException() {
        when(pageService.updatePageTitle(eq(999L), eq(1L), any(PageUpdateRequest.class)))
                .thenThrow(new PageNotFoundException("Page not found"));

        assertThatThrownBy(() -> mockMvc.perform(patch("/api/1/pages/999")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title":"Updated"}
                        """)))
                .isInstanceOf(ServletException.class)
                .hasCauseInstanceOf(PageNotFoundException.class);
    }

    @Test
    void createBlock_returnsCreatedWithLocationAndBody() throws Exception {
        Instant now = Instant.now();
        when(blockService.createBlock(eq(1L), eq(10L), any(BlockCreationRequest.class)))
                .thenReturn(new BlockResponse(50L, null, BlockType.TEXT, "Hello", 0, now, now));

        mockMvc.perform(post("/api/1/pages/10/blocks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"type":"TEXT","content":"Hello","sortOrder":0}
                                """))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "http://localhost/api/1/pages/10/blocks/50"))
                .andExpect(jsonPath("$.id").value(50))
                .andExpect(jsonPath("$.content").value("Hello"));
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
    void createBlock_propagatesBlockNotFoundException_whenParentMissing() {
        when(blockService.createBlock(eq(1L), eq(10L), any(BlockCreationRequest.class)))
                .thenThrow(new BlockNotFoundException("Block not found"));

        assertThatThrownBy(() -> mockMvc.perform(post("/api/1/pages/10/blocks")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"parentId":404,"type":"TEXT","content":"Hello"}
                        """)))
                .isInstanceOf(ServletException.class)
                .hasCauseInstanceOf(BlockNotFoundException.class);
    }

    @Test
    void updateBlock_returnsOkWithUpdatedBlock() throws Exception {
        Instant now = Instant.now();
        when(blockService.updateBlock(eq(1L), eq(10L), eq(50L), any(BlockUpdateRequest.class)))
                .thenReturn(new BlockResponse(50L, null, BlockType.H1, "Updated", 1, now, now));

        mockMvc.perform(patch("/api/1/pages/10/blocks/50")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"type":"H1","content":"Updated","sortOrder":1}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(50))
                .andExpect(jsonPath("$.type").value("H1"))
                .andExpect(jsonPath("$.content").value("Updated"));
    }

    @Test
    void updateBlock_propagatesBlockNotFoundException() {
        when(blockService.updateBlock(eq(1L), eq(10L), eq(404L), any(BlockUpdateRequest.class)))
                .thenThrow(new BlockNotFoundException("Block not found"));

        assertThatThrownBy(() -> mockMvc.perform(patch("/api/1/pages/10/blocks/404")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"content":"Updated"}
                        """)))
                .isInstanceOf(ServletException.class)
                .hasCauseInstanceOf(BlockNotFoundException.class);
    }
}
