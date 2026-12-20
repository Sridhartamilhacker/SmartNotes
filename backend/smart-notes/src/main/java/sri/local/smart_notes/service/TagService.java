package sri.local.smart_notes.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.PageNotFoundException;
import sri.local.smart_notes.exception.TagNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.Tag;
import sri.local.smart_notes.model.dto.TagCreationRequest;
import sri.local.smart_notes.model.dto.TagResponse;
import sri.local.smart_notes.repository.PageRepository;
import sri.local.smart_notes.repository.TagRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TagService {
    private final TagRepository tagRepo;
    private final PageRepository pageRepository;
    public List<Tag> getAllTagsForPage(Long userId, Long pageId){
        validateUser(userId);
        validatePage(userId, pageId);
        return tagRepo.findByUserIdAndPageIdOrderByName(userId,pageId);
    }
    public List<Tag> getAllTagsForUser(Long userId){
        validateUser(userId);
        return tagRepo.findAllByUserIdOrderByName(userId);
    }
    @Transactional
    public TagResponse createTagForUser(Long userId, TagCreationRequest req){
        validateUser(userId);
        var savedTag = tagRepo.save(req.toEntity(userId));
        return TagResponse.fromEntity(savedTag);
    }

    @Transactional
    public void createTagForPage(Long userId, Long tagId, Long pageId){
        validateUser(userId);
        validatePage(userId, pageId);
        if(!tagRepo.existsByIdAndUserId(tagId, userId)){
            throw new TagNotFoundException("The Tag with Id: " + tagId + " Not Found");
        }
        tagRepo.saveTagForPage(tagId, pageId);
    }
    @Transactional
    public void deleteTagForUser(Long userId, Long tagId){
        validateUser(userId);
        if(!tagRepo.existsByIdAndUserId(tagId,userId)){
            throw new TagNotFoundException("The Tag with Id: " + tagId + " Not Found");
        }
        tagRepo.deleteByIdAndUserId(tagId,userId);
    }
    @Transactional
    public int deleteTagForPage(Long userId, Long pageId,Long tagId){
        validateUser(userId);
        validatePage(userId,pageId);
        return tagRepo.deletedByPageId(tagId,pageId);
    }
    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
    }
    private void validatePage(Long userId, Long pageId){
        if(!pageRepository.existsByIdAndUserIdAndIsDeletedFalse(pageId,userId)){
            throw new PageNotFoundException("Page with ID: " + pageId + " Not found");
        }
    }
}
