package sri.local.smart_notes.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import sri.local.smart_notes.exception.BlockNotFoundException;
import sri.local.smart_notes.exception.InvalidBlockPropertyException;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.Block;
import sri.local.smart_notes.model.BlockType;
import sri.local.smart_notes.model.dto.BlockCreationRequest;
import sri.local.smart_notes.model.dto.BlockResponse;
import sri.local.smart_notes.model.dto.BlockUpdateRequest;
import sri.local.smart_notes.repository.BlockRepository;
import sri.local.smart_notes.repository.PageRepository;
import sri.local.smart_notes.validation.BlockPropertiesValidation;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BlockServiceTest {

    @Mock
    private BlockRepository blockRepository;

    @Mock
    private PageRepository pageRepository;

    @Spy
    private BlockPropertiesValidation propertiesValidation = new BlockPropertiesValidation();

    @InjectMocks
    private BlockService blockService;

    @Test
    void findAllBlocksByPage_returnsBlocks_whenPageExists() {
        Instant now = Instant.now();
        Block block = sampleBlock(1L, 10L, null, BlockType.TEXT, "Hello", 0);
        block.setProperties(Map.of("align", "left"));
        block.setCreatedAt(now);
        block.setUpdatedAt(now);
        List<BlockResponse> expected = List.of(BlockResponse.fromEntity(block));

        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findAllByPageIdAndIsDeletedFalseOrderBySortOrderAsc(10L)).thenReturn(List.of(block));

        List<BlockResponse> actual = blockService.findAllBlocksByPage(10L, 1L);

        assertThat(actual).isEqualTo(expected);
        verify(pageRepository).existsByIdAndUserIdAndIsDeletedFalse(10L, 1L);
        verify(blockRepository).findAllByPageIdAndIsDeletedFalseOrderBySortOrderAsc(10L);
    }

    @Test
    void findAllBlocksByPage_throwsPageNotFound_whenPageDoesNotExist() {
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(999L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> blockService.findAllBlocksByPage(999L, 1L))
                .isInstanceOf(PageNotFoundException.class)
                .hasMessageContaining("999");

        verify(blockRepository, never()).findAllByPageIdAndIsDeletedFalseOrderBySortOrderAsc(any());
    }

    private static Block sampleBlock(Long id, Long pageId, Long parentBlockId, BlockType type, String content, int sortOrder) {
        Block block = new Block();
        block.setId(id);
        block.setPageId(pageId);
        block.setParentBlockId(parentBlockId);
        block.setType(type);
        block.setContent(content);
        block.setSortOrder(sortOrder);
        return block;
    }

    @Test
    void createBlock_createsRootBlock_whenParentIdIsNull() {
        BlockCreationRequest req = new BlockCreationRequest(null, BlockType.TEXT, "Hello", null, 1);
        Block saved = sampleBlock(50L, 10L, null, BlockType.TEXT, "Hello", 1);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.save(any(Block.class))).thenReturn(saved);

        BlockResponse actual = blockService.createBlock(1L, 10L, req);

        assertThat(actual.id()).isEqualTo(50L);
        assertThat(actual.content()).isEqualTo("Hello");
        assertThat(actual.type()).isEqualTo(BlockType.TEXT);
        verify(blockRepository, never()).existsByIdAndPageIdAndIsDeletedFalse(any(), any());
        verify(blockRepository).save(any(Block.class));
    }

    @Test
    void createBlock_createsNestedBlock_whenParentExists() {
        Map<String, Object> props = Map.of("language", "java");
        BlockCreationRequest req = new BlockCreationRequest(5L, BlockType.CODE, "System.out.println();", props, 2);
        Block saved = sampleBlock(51L, 10L, 5L, BlockType.CODE, "System.out.println();", 2);
        saved.setProperties(props);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.existsByIdAndPageIdAndIsDeletedFalse(5L, 10L)).thenReturn(true);
        when(blockRepository.save(any(Block.class))).thenReturn(saved);

        BlockResponse actual = blockService.createBlock(1L, 10L, req);

        assertThat(actual.id()).isEqualTo(51L);
        assertThat(actual.parentBlockId()).isEqualTo(5L);
        assertThat(actual.properties()).isEqualTo(props);
        verify(blockRepository).existsByIdAndPageIdAndIsDeletedFalse(5L, 10L);
        verify(blockRepository).save(any(Block.class));
    }

    @Test
    void createBlock_throwsUserNotFound_whenUserIsInvalid() {
        BlockCreationRequest req = new BlockCreationRequest(null, BlockType.TEXT, "Hello", null, 0);

        assertThatThrownBy(() -> blockService.createBlock(2L, 10L, req))
                .isInstanceOf(UserNotFoundException.class);

        verify(pageRepository, never()).existsByIdAndUserIdAndIsDeletedFalse(any(), any());
        verify(blockRepository, never()).save(any());
    }

    @Test
    void createBlock_throwsPageNotFound_whenPageDoesNotExist() {
        BlockCreationRequest req = new BlockCreationRequest(null, BlockType.TEXT, "Hello", null, 0);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(999L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> blockService.createBlock(1L, 999L, req))
                .isInstanceOf(PageNotFoundException.class);

        verify(blockRepository, never()).save(any());
    }

    @Test
    void createBlock_throwsBlockNotFound_whenParentBlockDoesNotExist() {
        BlockCreationRequest req = new BlockCreationRequest(404L, BlockType.TEXT, "Hello", null, 0);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.existsByIdAndPageIdAndIsDeletedFalse(404L, 10L)).thenReturn(false);

        assertThatThrownBy(() -> blockService.createBlock(1L, 10L, req))
                .isInstanceOf(BlockNotFoundException.class)
                .hasMessageContaining("404");

        verify(blockRepository, never()).save(any());
    }

    @Test
    void findAllBlocksByPage_throwsUserNotFound_whenUserIsInvalid() {
        assertThatThrownBy(() -> blockService.findAllBlocksByPage(10L, 2L))
                .isInstanceOf(UserNotFoundException.class);

        verify(pageRepository, never()).existsByIdAndUserIdAndIsDeletedFalse(any(), any());
        verify(blockRepository, never()).findAllByPageIdAndIsDeletedFalseOrderBySortOrderAsc(any());
    }

    @Test
    void updateBlock_updatesAllProvidedFields_whenBlockExists() {
        Block existing = sampleBlock(50L, 10L, null, BlockType.TEXT, "Old", 0);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findByIdAndPageIdAndIsDeletedFalse(50L, 10L)).thenReturn(Optional.of(existing));
        when(blockRepository.existsByIdAndPageIdAndIsDeletedFalse(5L, 10L)).thenReturn(true);
        when(blockRepository.findAllChildBlockId(50L, 10L)).thenReturn(List.of(50L));

        Map<String, Object> props = Map.of("language", "java");
        BlockUpdateRequest req = new BlockUpdateRequest(BlockType.CODE, "Updated", props, 5L, 3);
        BlockResponse actual = blockService.updateBlock(1L, 10L, 50L, req);

        assertThat(actual.type()).isEqualTo(BlockType.CODE);
        assertThat(actual.content()).isEqualTo("Updated");
        assertThat(actual.properties()).isEqualTo(props);
        assertThat(actual.parentBlockId()).isEqualTo(5L);
        assertThat(actual.sortOrder()).isEqualTo(3);
        verify(blockRepository).save(existing);
    }

    @Test
    void updateBlock_throwsIllegalArgument_whenSelfParented() {
        Block existing = sampleBlock(50L, 10L, null, BlockType.TEXT, "Old", 0);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findByIdAndPageIdAndIsDeletedFalse(50L, 10L)).thenReturn(Optional.of(existing));

        BlockUpdateRequest req = new BlockUpdateRequest(null, null, null, 50L, null);
        assertThatThrownBy(() -> blockService.updateBlock(1L, 10L, 50L, req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("own parent");

        verify(blockRepository, never()).save(any());
    }

    @Test
    void updateBlock_throwsIllegalArgument_whenParentIsDescendant() {
        Block existing = sampleBlock(50L, 10L, null, BlockType.TEXT, "Old", 0);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findByIdAndPageIdAndIsDeletedFalse(50L, 10L)).thenReturn(Optional.of(existing));
        when(blockRepository.existsByIdAndPageIdAndIsDeletedFalse(51L, 10L)).thenReturn(true);
        when(blockRepository.findAllChildBlockId(50L, 10L)).thenReturn(List.of(50L, 51L));

        BlockUpdateRequest req = new BlockUpdateRequest(null, null, null, 51L, null);
        assertThatThrownBy(() -> blockService.updateBlock(1L, 10L, 50L, req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("descendant");

        verify(blockRepository, never()).save(any());
    }

    @Test
    void updateBlock_updatesOnlyNonNullFields_whenPartialRequest() {
        Map<String, Object> existingProps = Map.of("checked", true);
        Block existing = sampleBlock(50L, 10L, 2L, BlockType.H2, "Keep me", 4);
        existing.setProperties(existingProps);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findByIdAndPageIdAndIsDeletedFalse(50L, 10L)).thenReturn(Optional.of(existing));

        BlockUpdateRequest req = new BlockUpdateRequest(null, "New content", null, null, null);
        BlockResponse actual = blockService.updateBlock(1L, 10L, 50L, req);

        assertThat(actual.type()).isEqualTo(BlockType.H2);
        assertThat(actual.content()).isEqualTo("New content");
        assertThat(actual.properties()).isEqualTo(existingProps);
        assertThat(actual.parentBlockId()).isEqualTo(2L);
        assertThat(actual.sortOrder()).isEqualTo(4);
        verify(blockRepository).save(existing);
    }

    @Test
    void updateBlock_throwsUserNotFound_whenUserIsInvalid() {
        BlockUpdateRequest req = new BlockUpdateRequest(null, "Updated", null, null, null);

        assertThatThrownBy(() -> blockService.updateBlock(2L, 10L, 50L, req))
                .isInstanceOf(UserNotFoundException.class);

        verify(blockRepository, never()).findByIdAndPageIdAndIsDeletedFalse(any(), any());
        verify(blockRepository, never()).save(any());
    }

    @Test
    void updateBlock_throwsPageNotFound_whenPageDoesNotExist() {
        BlockUpdateRequest req = new BlockUpdateRequest(null, "Updated", null, null, null);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(999L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> blockService.updateBlock(1L, 999L, 50L, req))
                .isInstanceOf(PageNotFoundException.class);

        verify(blockRepository, never()).findByIdAndPageIdAndIsDeletedFalse(any(), any());
        verify(blockRepository, never()).save(any());
    }

    @Test
    void updateBlock_throwsBlockNotFound_whenBlockDoesNotExist() {
        BlockUpdateRequest req = new BlockUpdateRequest(null, "Updated", null, null, null);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findByIdAndPageIdAndIsDeletedFalse(404L, 10L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> blockService.updateBlock(1L, 10L, 404L, req))
                .isInstanceOf(BlockNotFoundException.class)
                .hasMessageContaining("404");

        verify(blockRepository, never()).save(any());
    }

    @Test
    void deleteBlocks_returnsOne_whenBlockAndChildrenDeleted() {
        List<Long> blockIds = List.of(50L, 51L);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findAllChildBlockId(50L, 10L)).thenReturn(blockIds);
        when(blockRepository.softDeleteByBlockIds(eq(10L), eq(blockIds), any(Instant.class))).thenReturn(2);

        int result = blockService.deleteBlocks(1L, 10L, 50L);

        assertThat(result).isEqualTo(1);
        verify(blockRepository).findAllChildBlockId(50L, 10L);
        verify(blockRepository).softDeleteByBlockIds(eq(10L), eq(blockIds), any(Instant.class));
    }

    @Test
    void deleteBlocks_throwsBlockNotFound_whenNoActiveBlocksFound() {
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findAllChildBlockId(404L, 10L)).thenReturn(List.of());

        assertThatThrownBy(() -> blockService.deleteBlocks(1L, 10L, 404L))
                .isInstanceOf(BlockNotFoundException.class)
                .hasMessageContaining("404");

        verify(blockRepository, never()).softDeleteByBlockIds(any(), any(), any());
    }

    @Test
    void deleteBlocks_returnsMinusOne_whenAffectedRowCountMismatches() {
        List<Long> blockIds = List.of(50L, 51L);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findAllChildBlockId(50L, 10L)).thenReturn(blockIds);
        when(blockRepository.softDeleteByBlockIds(eq(10L), eq(blockIds), any(Instant.class))).thenReturn(1);

        int result = blockService.deleteBlocks(1L, 10L, 50L);

        assertThat(result).isEqualTo(-1);
    }

    @Test
    void deleteBlocks_throwsUserNotFound_whenUserIsInvalid() {
        assertThatThrownBy(() -> blockService.deleteBlocks(2L, 10L, 50L))
                .isInstanceOf(UserNotFoundException.class);

        verify(pageRepository, never()).existsByIdAndUserIdAndIsDeletedFalse(any(), any());
        verify(blockRepository, never()).findAllChildBlockId(any(), any());
    }

    @Test
    void deleteBlocks_throwsPageNotFound_whenPageDoesNotExist() {
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(999L, 1L)).thenReturn(false);

        assertThatThrownBy(() -> blockService.deleteBlocks(1L, 999L, 50L))
                .isInstanceOf(PageNotFoundException.class);

        verify(blockRepository, never()).findAllChildBlockId(any(), any());
        verify(blockRepository, never()).softDeleteByBlockIds(any(), any(), any());
    }

    @Test
    void updateBlock_validatesPropertiesAgainstExistingType_whenTypeIsOmitted() {
        Block existing = sampleBlock(50L, 10L, null, BlockType.TODO, "Task", 0);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findByIdAndPageIdAndIsDeletedFalse(50L, 10L)).thenReturn(Optional.of(existing));

        BlockUpdateRequest req = new BlockUpdateRequest(null, null, Map.of("checked", true), null, null);
        BlockResponse actual = blockService.updateBlock(1L, 10L, 50L, req);

        assertThat(actual.type()).isEqualTo(BlockType.TODO);
        assertThat(actual.properties()).isEqualTo(Map.of("checked", true));
        verify(blockRepository).save(existing);
    }

    @Test
    void updateBlock_throwsInvalidBlockProperty_whenChangingTypeLeavesIncompatibleProperties() {
        Block existing = sampleBlock(50L, 10L, null, BlockType.TODO, "Task", 0);
        existing.setProperties(Map.of("checked", true));
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findByIdAndPageIdAndIsDeletedFalse(50L, 10L)).thenReturn(Optional.of(existing));

        BlockUpdateRequest req = new BlockUpdateRequest(BlockType.TEXT, null, null, null, null);

        assertThatThrownBy(() -> blockService.updateBlock(1L, 10L, 50L, req))
                .isInstanceOf(InvalidBlockPropertyException.class);
        verify(blockRepository, never()).save(any());
    }

    @Test
    void updateBlock_allowsClearingPropertiesWithEmptyMap_whenChangingType() {
        Block existing = sampleBlock(50L, 10L, null, BlockType.TODO, "Task", 0);
        existing.setProperties(Map.of("checked", true));
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.findByIdAndPageIdAndIsDeletedFalse(50L, 10L)).thenReturn(Optional.of(existing));

        BlockUpdateRequest req = new BlockUpdateRequest(BlockType.TEXT, null, Map.of(), null, null);
        BlockResponse actual = blockService.updateBlock(1L, 10L, 50L, req);

        assertThat(actual.type()).isEqualTo(BlockType.TEXT);
        assertThat(actual.properties()).isEmpty();
        verify(blockRepository).save(existing);
    }

    @Test
    void createBlock_acceptsValidTablePropertiesWithRowHeightsAndHasHeaderRow() {
        Map<String, Object> props = Map.of(
                "columnWidths", List.of(120, 240),
                "rowHeights", List.of(40, 60),
                "hasHeaderRow", true
        );
        BlockCreationRequest req = new BlockCreationRequest(null, BlockType.TABLE, "| A | B |\n| --- | --- |\n| 1 | 2 |", props, 0);
        Block saved = sampleBlock(52L, 10L, null, BlockType.TABLE, req.content(), 0);
        saved.setProperties(props);
        when(pageRepository.existsByIdAndUserIdAndIsDeletedFalse(10L, 1L)).thenReturn(true);
        when(blockRepository.save(any(Block.class))).thenReturn(saved);

        BlockResponse actual = blockService.createBlock(1L, 10L, req);

        assertThat(actual.type()).isEqualTo(BlockType.TABLE);
        assertThat(actual.properties()).isEqualTo(props);
        verify(blockRepository).save(any(Block.class));
    }
}
