package sri.local.smart_notes.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.model.BlockType;
import sri.local.smart_notes.model.dto.BlockResponse;
import sri.local.smart_notes.repository.BlockRepository;
import sri.local.smart_notes.repository.PageRepository;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BlockServiceTest {

    @Mock
    private BlockRepository blockRepository;

    @Mock
    private PageRepository pageRepository;

    @InjectMocks
    private BlockService blockService;

    @Test
    void findAllBlocksByPage_returnsBlocks_whenPageExists() {
        Instant now = Instant.now();
        List<BlockResponse> expected = List.of(
                new BlockResponse(1L, null, BlockType.TEXT, "Hello", 0, now, now)
        );
        when(pageRepository.existsById(10L)).thenReturn(true);
        when(blockRepository.findAllByPageId(10L)).thenReturn(expected);

        List<BlockResponse> actual = blockService.findAllBlocksByPage(10L);

        assertThat(actual).isEqualTo(expected);
        verify(pageRepository).existsById(10L);
        verify(blockRepository).findAllByPageId(10L);
    }

    @Test
    void findAllBlocksByPage_throwsPageNotFound_whenPageDoesNotExist() {
        when(pageRepository.existsById(999L)).thenReturn(false);

        assertThatThrownBy(() -> blockService.findAllBlocksByPage(999L))
                .isInstanceOf(PageNotFoundException.class)
                .hasMessageContaining("999");

        verify(blockRepository, never()).findAllByPageId(any());
    }
}
