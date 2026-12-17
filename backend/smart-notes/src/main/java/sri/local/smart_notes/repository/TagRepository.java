package sri.local.smart_notes.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import sri.local.smart_notes.model.Tag;

import java.util.List;
import java.util.Optional;

public interface TagRepository extends JpaRepository<Tag, Long> {
    @Query("""
        SELECT t from Page p JOIN p.tags t
        WHERE p.id = :pageId AND p.userId = :userId AND p.isDeleted = false
        ORDER BY t.name
    """)
    List<Tag> findByUserIdAndPageIdOrderByName(Long userId, Long pageId);
}
