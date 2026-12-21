package sri.local.smart_notes.controller;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.dto.TrashViewResponse;
import sri.local.smart_notes.service.PageService;

import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TrashController.class)
class TrashControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PageService pageService;

    @Test
    void getAllDeletedPages_returnsOkWithPaginatedTrashItems() throws Exception {
        Pageable expectedPageable = PageRequest.of(0, 20);
        Instant deletedAt = Instant.parse("2026-12-21T08:00:00Z");
        Page<TrashViewResponse> page = new PageImpl<>(
                List.of(new TrashViewResponse(12L, null, "Old Notes", deletedAt)),
                expectedPageable,
                1
        );
        when(pageService.getAllDeletedPages(1L, expectedPageable)).thenReturn(page);

        mockMvc.perform(get("/api/1/trash"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(12))
                .andExpect(jsonPath("$.content[0].parentId").isEmpty())
                .andExpect(jsonPath("$.content[0].title").value("Old Notes"))
                .andExpect(jsonPath("$.content[0].deletedAt").value("2026-12-21T08:00:00Z"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void getAllDeletedPages_clampsNegativePageAndOversizedSize() throws Exception {
        Pageable expectedPageable = PageRequest.of(0, 50);
        when(pageService.getAllDeletedPages(1L, expectedPageable))
                .thenReturn(Page.empty(expectedPageable));

        mockMvc.perform(get("/api/1/trash")
                        .param("page", "-3")
                        .param("size", "200"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content").isEmpty());

        verify(pageService).getAllDeletedPages(1L, expectedPageable);
    }

    @Test
    void getAllDeletedPages_clampsZeroSizeToOne() throws Exception {
        Pageable expectedPageable = PageRequest.of(0, 1);
        when(pageService.getAllDeletedPages(1L, expectedPageable))
                .thenReturn(Page.empty(expectedPageable));

        mockMvc.perform(get("/api/1/trash").param("size", "0"))
                .andExpect(status().isOk());

        verify(pageService).getAllDeletedPages(1L, expectedPageable);
    }

    @Test
    void getAllDeletedPages_returnsNotFound_whenUserMissing() throws Exception {
        when(pageService.getAllDeletedPages(eq(2L), any(Pageable.class)))
                .thenThrow(new UserNotFoundException("The user with 2 Not Found"));

        mockMvc.perform(get("/api/2/trash"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("The user with 2 Not Found"));
    }
}
