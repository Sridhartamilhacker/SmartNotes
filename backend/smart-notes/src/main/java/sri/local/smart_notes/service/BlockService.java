package sri.local.smart_notes.service;

import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.BlockNotFoundException;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.BlockType;
import sri.local.smart_notes.model.dto.BlockCreationRequest;
import sri.local.smart_notes.model.dto.BlockResponse;
import sri.local.smart_notes.model.dto.BlockUpdateRequest;
import sri.local.smart_notes.repository.BlockRepository;
import sri.local.smart_notes.repository.PageRepository;
import sri.local.smart_notes.validation.BlockPropertiesValidation;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BlockService {
    private final BlockRepository blockRepository;
    private final PageRepository pageRepository;
    private final BlockPropertiesValidation propertiesValidation;
    public List<BlockResponse> findAllBlocksByPage(Long pageId, Long userId){
        validateUser(userId);
        validatePage(pageId, userId);
        var blocks = blockRepository.findAllByPageIdAndIsDeletedFalseOrderBySortOrderAsc(pageId);
        return blocks.stream().map(BlockResponse::fromEntity).toList();
    }

    @Transactional
    public BlockResponse createBlock(Long userId,Long pageId, BlockCreationRequest req){
        validateUser(userId);
        validatePage(pageId,userId);
        if(req.parentId() != null){
            validateBlock(req.parentId(),pageId);
        }
        if (req.type() == BlockType.TABLE) {
            propertiesValidation.validateTableContent(req.content());
        }
        propertiesValidation.validate(req.type(),req.properties());
        var savedBlock = blockRepository.save(req.toEntity(pageId));
        return BlockResponse.fromEntity(savedBlock);
    }
    @Transactional
    public BlockResponse updateBlock(Long userId, Long pageId,Long blockId, BlockUpdateRequest req){
        validateUser(userId);
        validatePage(pageId,userId);
        var block = blockRepository.findByIdAndPageIdAndIsDeletedFalse(blockId,pageId).orElseThrow(() ->
            new BlockNotFoundException("The Block with Id: " + blockId + " Not found")
        );
        if(req.parentBlockId() != null){
            if (req.parentBlockId().equals(blockId)) {
                throw new IllegalArgumentException("A block cannot be its own parent");
            }
            validateBlock(req.parentBlockId(), pageId);
            if (blockRepository.findAllChildBlockId(blockId, pageId).contains(req.parentBlockId())) {
                throw new IllegalArgumentException("A block cannot be nested under its own descendant");
            }
            block.setParentBlockId(req.parentBlockId());
        }
        BlockType effectiveType = req.type() != null ? req.type() : block.getType();
        if(effectiveType == BlockType.TABLE){
            String effectiveContent = req.content() != null ? req.content() : block.getContent();
            propertiesValidation.validateTableContent(effectiveContent);
        }
        if (req.properties() != null) {
            propertiesValidation.validate(effectiveType, req.properties());
            block.setProperties(req.properties());
        } else if (req.type() != null && req.type() != block.getType()) {
            propertiesValidation.validate(effectiveType, block.getProperties());
        }
        if(req.content() != null){
            block.setContent(req.content());
        }
        if (req.type() != null) {
            block.setType(req.type());
        }
        if(req.sortOrder() != null){
            block.setSortOrder(req.sortOrder());
        }
        blockRepository.save(block);
        return BlockResponse.fromEntity(block);
    }
    @Transactional
    public int deleteBlocks(Long userId, Long pageId,Long blockId){
        validateUser(userId);
        validatePage(pageId,userId);
        List<Long> childBlockIds = blockRepository.findAllChildBlockId(blockId, pageId);
        if(childBlockIds.isEmpty()){
            throw new BlockNotFoundException("The Block with Id: " + blockId + " Not found");
        }
        int affectedRow =  blockRepository.softDeleteByBlockIds( pageId, childBlockIds, Instant.now());
        return childBlockIds.size() == affectedRow ? 1 : -1;
    }
    private void validatePage(@NotNull Long pageId, Long userId){
        if(!pageRepository.existsByIdAndUserIdAndIsDeletedFalse(pageId,userId)){
            throw new PageNotFoundException("The page with page id : " + pageId + " not found");
        }
    }
    private void validateBlock(Long blockId, Long pageId){
        if(!blockRepository.existsByIdAndPageIdAndIsDeletedFalse(blockId,pageId)){
            throw new BlockNotFoundException("The Block with Id: " + blockId + " Not found");
        }
    }
    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
    }
}
