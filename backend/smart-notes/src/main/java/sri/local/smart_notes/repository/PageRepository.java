package sri.local.smart_notes.repository;


import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.model.dto.PageResponse;
import sri.local.smart_notes.projection.TrashViewProjection;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface PageRepository extends JpaRepository<Page, Long> {

    @Query("""
        SELECT new sri.local.smart_notes.model.dto.PageResponse(p.id,p.parentId,p.title,p.sortOrder,p.description,p.createdAt,p.updatedAt)
        FROM Page p
        WHERE p.userId = :userId AND p.parentId IS NULL AND p.isDeleted = false
        ORDER BY p.sortOrder ASC
    """)
    List<PageResponse> findRootPagesByUser(@Param("userId") Long userId);
    @Query("""
        SELECT new sri.local.smart_notes.model.dto.PageResponse(p.id,p.parentId,p.title,p.sortOrder,p.description,p.createdAt,p.updatedAt)
        FROM Page p
        WHERE p.userId = :userId AND p.parentId = :parentId AND p.isDeleted = false
        ORDER BY p.sortOrder ASC
    """)
    List<PageResponse> findAllChildPages(@Param("userId") Long userId, @Param("parentId") Long parentId);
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
    @Query(value = """
    WITH RECURSIVE tree AS (
            SELECT id FROM pages
            WHERE id = :pageId AND user_id = :userId AND is_deleted = true
            UNION ALL
            SELECT p.id FROM pages p
            JOIN tree t ON p.parent_id = t.id
            WHERE p.is_deleted = true AND p.user_id = :userId
        )
        SELECT id FROM tree
    """,  nativeQuery = true)
    List<Long> findDeletedChildPageIds(@Param("userId") Long userId, @Param("pageId") Long parentId);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
        UPDATE Page p
        SET p.isDeleted = true, p.deletedAt = :now
        WHERE p.id IN :pageId AND p.userId = :userId AND p.isDeleted = false
        """)
    int softDeleteByPageIds( @Param("userId") Long userId, @Param("pageId") List<Long> pageId , @Param("now") Instant deletedAt);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
        UPDATE Page p
        SET p.isDeleted = false, p.deletedAt = NULL, p.updatedAt = :now
        WHERE p.id IN :pageId AND p.userId = :userId AND p.isDeleted = true
        """)
    int restoreSoftDeletedPages(@Param("userId") Long userId, @Param("pageId") List<Long> pageId, @Param("now") Instant restoredAt);
    @Query(value = """
    select p.id AS id,p.parent_id AS parentId ,p.title AS title ,p.deleted_at AS deletedAt
    from pages p
    left join pages parent on parent.id = p.parent_id and parent.user_id = :userId
    where p.user_id = :userId AND p.is_deleted = true and (p.parent_id is null OR parent.is_deleted = false)
    order by p.deleted_at desc
    """,
    countQuery = """
    select COUNT(p.id)
    from pages p
    left join pages parent on parent.id = p.parent_id and parent.user_id = :userId
    where p.user_id = :userId AND p.is_deleted = true and (p.parent_id is null OR parent.is_deleted = false)
    """,
            nativeQuery = true)
    org.springframework.data.domain.Page<TrashViewProjection> findAllDeletedPages(@Param("userId") Long userId, Pageable pageable);
}

