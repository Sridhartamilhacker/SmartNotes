package sri.local.smart_notes.service;

import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.model.dto.BlockResponse;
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
        if(!pageRepository.existsById(pageId)){
            throw new PageNotFoundException("The page with page id : " + pageId + " not found");
        }
        return blockRepository.findAllByPageId(pageId);
    }
}
