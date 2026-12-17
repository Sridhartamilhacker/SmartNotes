package sri.local.smart_notes.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.model.dto.PageResponse;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface PageRepository extends JpaRepository<Page, Long> {
    @Query("""
    select new sri.local.smart_notes.model.dto.PageResponse(
        p.id, p.parentId, p.title, p.sortOrder, p.description, p.createdAt, p.updatedAt
    )
    from Page p
    where p.userId = ?1 and p.parentId is null and p.isDeleted = false
    order by p.sortOrder asc
""")
    List<PageResponse> findAllByUser(Long userId);
    @Query("""
        select new sri.local.smart_notes.model.dto.PageResponse(
            p.id, p.parentId, p.title, p.sortOrder, p.description, p.createdAt, p.updatedAt
        )
        from Page p
        where p.userId = ?1 and p.parentId = ?2 and p.isDeleted = false
        order by p.sortOrder asc
"""
    )
    List<PageResponse> findAllByParentId(Long userId, Long parentId);
    Optional<Page> findByIdAndUserIdAndIsDeletedFalse(Long pageId, Long userId);
    boolean existsByIdAndUserIdAndIsDeletedFalse(Long id, Long userId);
    @Query(value = """
    WITH RECURSIVE tree AS (
            SELECT id FROM pages
            WHERE id = :pageId AND user_id = :userId AND is_deleted = false
            UNION ALL
            SELECT p.id FROM pages p
            JOIN tree t ON p.parent_id = t.id
            WHERE p.is_deleted = false
        )
        SELECT id FROM tree
    """,  nativeQuery = true)
    List<Long> findChildPageIds(@Param("userId") Long userId, @Param("pageId") Long parentId);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
        UPDATE Page p
        SET p.isDeleted = true, p.deletedAt = :now
        WHERE p.id IN :pageId AND p.userId = :userId AND p.isDeleted = false
        """)
    int softDeleteByPageIds( @Param("userId") Long userId, @Param("pageId") List<Long> pageId , @Param("now") Instant deletedAt);
}

