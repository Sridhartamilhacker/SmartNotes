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
import sri.local.smart_notes.model.dto.SearchResponse;
import sri.local.smart_notes.service.SearchService;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(SearchController.class)
class SearchControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SearchService searchService;

    @Test
    void searchTag_returnsOkWithPaginatedResults() throws Exception {
        Pageable expectedPageable = PageRequest.of(0, 20);
        Page<SearchResponse> page = new PageImpl<>(
                List.of(new SearchResponse(7L, "Java Notes")),
                expectedPageable,
                1
        );
        when(searchService.searchPagesByTag(1L, "java", expectedPageable)).thenReturn(page);

        mockMvc.perform(get("/api/1/search/").param("query", "java"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].pageId").value(7))
                .andExpect(jsonPath("$.content[0].title").value("Java Notes"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void searchTag_clampsNegativePageAndOversizedSize() throws Exception {
        Pageable expectedPageable = PageRequest.of(0, 50);
        when(searchService.searchPagesByTag(eq(1L), eq("spring"), eq(expectedPageable)))
                .thenReturn(Page.empty(expectedPageable));

        mockMvc.perform(get("/api/1/search/")
                        .param("query", "spring")
                        .param("page", "-5")
                        .param("size", "999"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content").isEmpty());

        verify(searchService).searchPagesByTag(1L, "spring", expectedPageable);
    }

    @Test
    void searchTag_clampsZeroSizeToOne() throws Exception {
        Pageable expectedPageable = PageRequest.of(0, 1);
        when(searchService.searchPagesByTag(eq(1L), eq("db"), eq(expectedPageable)))
                .thenReturn(Page.empty(expectedPageable));

        mockMvc.perform(get("/api/1/search/")
                        .param("query", "db")
                        .param("size", "0"))
                .andExpect(status().isOk());

        verify(searchService).searchPagesByTag(1L, "db", expectedPageable);
    }

    @Test
    void searchTag_returnsNotFound_whenUserMissing() throws Exception {
        when(searchService.searchPagesByTag(eq(2L), eq("java"), any(Pageable.class)))
                .thenThrow(new UserNotFoundException("User Not Found With ID: 2"));

        mockMvc.perform(get("/api/2/search/").param("query", "java"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("User Not Found With ID: 2"));
    }

    @Test
    void searchTag_returnsBadRequest_whenQueryParamMissing() throws Exception {
        mockMvc.perform(get("/api/1/search/"))
                .andExpect(status().isBadRequest());
    }
}
