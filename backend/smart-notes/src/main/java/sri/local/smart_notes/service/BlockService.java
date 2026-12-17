package sri.local.smart_notes.service;

import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.BlockNotFoundException;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.dto.BlockCreationRequest;
import sri.local.smart_notes.model.dto.BlockResponse;
import sri.local.smart_notes.model.dto.BlockUpdateRequest;
import sri.local.smart_notes.repository.BlockRepository;
import sri.local.smart_notes.repository.PageRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BlockService {
    private final BlockRepository blockRepository;
    private final PageRepository pageRepository;

    public List<BlockResponse> findAllBlocksByPage(@NotNull Long pageId){
        validatePage(pageId);
        return blockRepository.findAllByPageId(pageId);
    }

    @Transactional
    public BlockResponse createBlock(Long userId,Long pageId, BlockCreationRequest req){
        validateUser(userId);
        validatePage(pageId);
        if( req.parentId() != null){
            validateBlock(req.parentId());
        }
        var savedBlock = blockRepository.save(req.toEntity(pageId));
        return BlockResponse.fromEntity(savedBlock);
    }
    @Transactional
    public BlockResponse updateBlock(Long userId, Long pageId,Long blockId, BlockUpdateRequest req){
        validateUser(userId);
        validatePage(pageId);
        var block = blockRepository.findById(blockId).orElseThrow(() ->
            new BlockNotFoundException("The Block with Id: " + blockId + " Not found")
        );
        if(req.parentBlockId() != null){
            block.setParentBlockId(req.parentBlockId());
        }
        if(req.content() != null){
            block.setContent(req.content());
        }
        if(req.type() != null){
            block.setType(req.type());
        }
        if(req.sortOrder() != null){
            block.setSortOrder(req.sortOrder());
        }
        blockRepository.save(block);
        return BlockResponse.fromEntity(block);
    }
    private void validatePage(@NotNull Long pageId){
        if(!pageRepository.existsById(pageId)){
            throw new PageNotFoundException("The page with page id : " + pageId + " not found");
        }
    }
    private void validateBlock(@NotNull Long blockId){
        if(!blockRepository.existsById(blockId)){
            throw new BlockNotFoundException("The Block with Id: " + blockId + " Not found");
        }
    }
    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
    }
}
