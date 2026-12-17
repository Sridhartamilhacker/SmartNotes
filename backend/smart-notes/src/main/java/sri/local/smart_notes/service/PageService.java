package sri.local.smart_notes.service;

import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.model.dto.PageCreationRequest;
import sri.local.smart_notes.model.dto.PageResponse;
import sri.local.smart_notes.model.dto.PageTitleUpdateRequest;
import sri.local.smart_notes.repository.PageRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PageService {
    private final PageRepository pageRepo;

    public List<PageResponse> findAllRootPagesByUser( @NotNull Long userId){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
        return pageRepo.findAllByUser(userId);
    }
    public List<PageResponse> findAllChildPages(@NotNull Long userId, @NotNull Long pageId){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
        return pageRepo.findAllByParentId(userId,pageId);
    }

    @Transactional
    public String updatePageTitle(@NotNull Long pageId, @NotNull Long userId, PageTitleUpdateRequest req){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
        pageRepo.updatePageTitle(req.title(), pageId);
        return req.title();
    }
    @Transactional
    public PageResponse createPage(Long userId, PageCreationRequest req){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
        var page = req.toEntity();
        page.setUserId(userId);
        var saved = pageRepo.save(page);
        return PageResponse.fromEntity(saved);
    }
}
