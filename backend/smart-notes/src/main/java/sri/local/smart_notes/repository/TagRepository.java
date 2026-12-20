package sri.local.smart_notes.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sri.local.smart_notes.model.Tag;
import sri.local.smart_notes.projection.SearchProjection;

import java.util.List;

public interface TagRepository extends JpaRepository<Tag, Long> {
    @Query(value = """
        SELECT t.id, t.name, t.user_id
        FROM tags t
        JOIN page_tags pt ON t.id = pt.tag_id
        JOIN pages p ON pt.page_id = p.id
        WHERE t.user_id = :userId
          AND p.user_id = :userId
          AND pt.page_id = :pageId
          AND p.is_deleted = false
        ORDER BY t.name ASC
    """, nativeQuery = true)
    List<Tag> findByUserIdAndPageIdOrderByName(@Param("userId") Long userId, @Param("pageId") Long pageId);
    List<Tag> findAllByUserIdOrderByName(Long userId);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
        INSERT IGNORE INTO page_tags (page_id, tag_id) VALUES (:pageId, :tagId)
    """, nativeQuery = true)
    void saveTagForPage(@Param("tagId") Long tagId, @Param("pageId") Long pageId);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
        DELETE FROM page_tags WHERE tag_id = :tagId AND page_id = :pageId
    """, nativeQuery = true)
    int deletedByPageId(@Param("tagId") Long tagId, @Param("pageId") Long pageId);
    @Query(value = """
        SELECT DISTINCT p.id AS pageId, p.title AS title
        FROM tags t
        JOIN page_tags pt ON t.id = pt.tag_id
        JOIN pages p ON pt.page_id = p.id
        WHERE t.user_id = :userId
          AND p.user_id = :userId
          AND p.is_deleted = false
          AND t.name LIKE CONCAT('%', :query, '%') ESCAPE '\\\\'
        ORDER BY p.id ASC
        """,
        countQuery = """
        SELECT COUNT(DISTINCT p.id)
        FROM tags t
        JOIN page_tags pt ON t.id = pt.tag_id
        JOIN pages p ON pt.page_id = p.id
        WHERE t.user_id = :userId
          AND p.user_id = :userId
          AND p.is_deleted = false
          AND t.name LIKE CONCAT('%', :query, '%') ESCAPE '\\\\'
        """, nativeQuery = true)
    Page<SearchProjection> searchPages(@Param("userId") Long userId, @Param("query") String query, Pageable pageable);
    boolean existsByIdAndUserId(Long id, Long userId);
    void deleteByIdAndUserId(Long id, Long userId);
}
