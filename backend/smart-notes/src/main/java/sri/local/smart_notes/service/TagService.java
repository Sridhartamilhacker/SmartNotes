package sri.local.smart_notes.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sri.local.smart_notes.exception.UserNotFoundException;
import sri.local.smart_notes.model.Tag;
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
    private void validateUser(Long userId){
        if(userId != 1){
            throw new UserNotFoundException("The user with " + userId + " Not Found");
        }
    }
}
