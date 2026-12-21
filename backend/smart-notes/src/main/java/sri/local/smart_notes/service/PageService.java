package sri.local.smart_notes.service;

import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.dto.PageCreationRequest;
import sri.local.smart_notes.model.dto.PageResponse;
import sri.local.smart_notes.model.dto.PageUpdateRequest;
import sri.local.smart_notes.model.dto.TrashViewResponse;
import sri.local.smart_notes.repository.PageRepository;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PageService {
    private final PageRepository pageRepo;
    private final TagService tagService;

    public List<PageResponse> findAllRootPagesByUser( @NotNull Long userId){
        validateUser(userId);
        return  pageRepo.findRootPagesByUser(userId);
    }
    public List<PageResponse> findAllChildPages(@NotNull Long userId, @NotNull Long pageId){
        validateUser(userId);
        if (!pageRepo.existsByIdAndUserIdAndIsDeletedFalse(pageId, userId)) {
            throw new PageNotFoundException("Page was not found with ID: " + pageId);
        }
        return pageRepo.findAllChildPages(userId, pageId);
    }

    @Transactional
    public PageResponse updatePageTitle(@NotNull Long pageId, @NotNull Long userId, PageUpdateRequest req){
        validateUser(userId);
        var savedPage = pageRepo.findByIdAndUserIdAndIsDeletedFalse(pageId,userId).orElseThrow(
                () -> new PageNotFoundException("Page was not found with ID: " + pageId));
        if(req.title() != null){
            savedPage.setTitle(req.title().trim());
        }
        if(req.sortOrder() != null){
            savedPage.setSortOrder(req.sortOrder());
        }
        if(req.description() != null){
            savedPage.setDescription(req.description());
        }
        if(req.tagIds() != null && !req.tagIds().isEmpty()){
            for(var tag : req.tagIds()){
                tagService.createTagForPage(userId,tag,pageId);
            }
        }
        pageRepo.save(savedPage);
        return PageResponse.fromEntity(savedPage);
    }
    @Transactional
    public PageResponse createPage(Long userId, PageCreationRequest req){
        validateUser(userId);
        if(req.parentId() != null && !pageRepo.existsByIdAndUserIdAndIsDeletedFalse(req.parentId(),userId)){
            throw new PageNotFoundException("Page was not found with ID: " + req.parentId());
        }
        var page = req.toEntity();
        page.setUserId(userId);
        var saved = pageRepo.save(page);
        return PageResponse.fromEntity(saved);
    }
    @Transactional
    public int softDeletePage(Long userId, Long pageId){
        validateUser(userId);
        List<Long> childPageIds = pageRepo.findChildPageIds(userId, pageId);
        if(childPageIds.isEmpty()){
            throw new PageNotFoundException("Page was not found with ID: " + pageId);
        }
        int rowsAffected =  pageRepo.softDeleteByPageIds(userId, childPageIds, Instant.now());
        return childPageIds.size() == rowsAffected ? 1 : -1;
    }
    public Page<TrashViewResponse> getAllDeletedPages(Long userId, Pageable pageable){
        validateUser(userId);
        var deletedPages = pageRepo.findAllDeletedPages(userId,pageable);
        return deletedPages.map(p -> new TrashViewResponse(p.getId(),p.getParentId(),p.getTitle(),p.getDeletedAt()));
    }
    @Transactional
    public boolean restoreSoftDeletedPages(Long userId, Long pageId){
        validateUser(userId);
        List<Long> childPageIds = pageRepo.findDeletedChildPageIds(userId, pageId);
        if(childPageIds.isEmpty()){
            throw new PageNotFoundException("Page was not found with ID: " + pageId);
        }
        int rowsAffected = pageRepo.restoreSoftDeletedPages(userId,childPageIds,Instant.now());
        return childPageIds.size() == rowsAffected;
    }

    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
    }
}
