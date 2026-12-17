package sri.local.smart_notes.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.TagNotFoundException;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.Tag;
import sri.local.smart_notes.model.dto.TagCreationRequest;
import sri.local.smart_notes.model.dto.TagResponse;
import sri.local.smart_notes.repository.TagRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class TagService {
    private final TagRepository tagRepo;
    public List<Tag> getAllTagsForPage(Long userId, Long pageId){
        validateUser(userId);
        return tagRepo.findByUserIdAndPageIdOrderByName(userId,pageId);
    }
    public List<Tag> getAllTagsForUser(Long userId){
        validateUser(userId);
        return tagRepo.findAllByUserIdAndOrderByName(userId);
    }
    public TagResponse createTagForUser(Long userId, TagCreationRequest req){
        validateUser(userId);
        var savedTag = tagRepo.save(req.toEntity(userId));
        return TagResponse.fromEntity(savedTag);
    }
    public void deleteTagForUser(Long userId, Long tagId){
        validateUser(userId);
        if(!tagRepo.existsByIdAndUserId(tagId,userId)){
            throw new TagNotFoundException("The Tag with Id: " + tagId + " Not Found");
        }
        tagRepo.deleteByIdAndUserId(tagId,userId);
    }
    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
    }
}
