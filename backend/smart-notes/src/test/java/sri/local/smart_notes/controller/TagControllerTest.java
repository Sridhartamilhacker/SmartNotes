package sri.local.smart_notes.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import sri.local.smart_notes.exception.TagNotFoundException;
import sri.local.smart_notes.model.Tag;
import sri.local.smart_notes.model.dto.TagCreationRequest;
import sri.local.smart_notes.model.dto.TagResponse;
import sri.local.smart_notes.service.TagService;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TagController.class)
class TagControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TagService tagService;

    @Test
    void getAllTagsByUser_returnsTagResponsesWithoutUserId() throws Exception {
        Tag tag = new Tag();
        tag.setId(3L);
        tag.setUserId(1L);
        tag.setName("java");
        when(tagService.getAllTagsForUser(1L)).thenReturn(List.of(tag));

        mockMvc.perform(get("/api/1/tags"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(3))
                .andExpect(jsonPath("$[0].name").value("java"))
                .andExpect(jsonPath("$[0].userId").doesNotExist());
    }

    @Test
    void createTagForUser_returnsCreatedWithLocation() throws Exception {
        when(tagService.createTagForUser(eq(1L), any(TagCreationRequest.class)))
                .thenReturn(new TagResponse(9L, "spring"));

        mockMvc.perform(post("/api/1/tags")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"spring"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "http://localhost/api/1/tags/9"))
                .andExpect(jsonPath("$.id").value(9))
                .andExpect(jsonPath("$.name").value("spring"));
    }

    @Test
    void createTagForUser_returnsConflict_whenDuplicate() throws Exception {
        when(tagService.createTagForUser(eq(1L), any(TagCreationRequest.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key"));

        mockMvc.perform(post("/api/1/tags")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"spring"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.title").value("Resource Conflict"));
    }

    @Test
    void deleteTagForUser_returnsNoContent() throws Exception {
        mockMvc.perform(delete("/api/1/tags/3"))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteTagForUser_returnsNotFound_whenMissing() throws Exception {
        doThrow(new TagNotFoundException("The Tag with Id: 99 Not Found"))
                .when(tagService).deleteTagForUser(1L, 99L);

        mockMvc.perform(delete("/api/1/tags/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("The Tag with Id: 99 Not Found"));
    }
}
