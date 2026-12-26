package sri.local.smart_notes.repository;


import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.model.dto.PageResponse;
import sri.local.smart_notes.projection.PageSearchProjection;
import sri.local.smart_notes.projection.TrashViewProjection;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface PageRepository extends JpaRepository<Page, Long> {

    @Query("""
        SELECT new sri.local.smart_notes.model.dto.PageResponse(p.id,p.parentId,p.title,p.sortOrder,p.description,p.cover,p.createdAt,p.updatedAt)
        FROM Page p
        WHERE p.userId = :userId AND p.parentId IS NULL AND p.isDeleted = false
        ORDER BY p.sortOrder ASC
    """)
    List<PageResponse> findRootPagesByUser(@Param("userId") Long userId);
    @Query("""
        SELECT new sri.local.smart_notes.model.dto.PageResponse(p.id,p.parentId,p.title,p.sortOrder,p.description,p.cover,p.createdAt,p.updatedAt)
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

    @Query(value =
            """
    SELECT
        ranked.page_id    AS pageId,
        ranked.title      AS title,
        ranked.block_id   AS blockId,
        ranked.match_type AS matchType,
        ranked.snippet    AS snippet,
        ranked.score      AS score
    FROM (
        SELECT
            combined.page_id,
            combined.title,
            combined.block_id,
            combined.match_type,
            combined.snippet,
            combined.score,
            ROW_NUMBER() OVER (
                PARTITION BY combined.page_id
                ORDER BY
                    combined.score DESC,
                    CASE WHEN combined.block_id IS NULL THEN 0 ELSE 1 END ASC
            ) AS rn
        FROM (
            SELECT
                p.id AS page_id,
                p.title AS title,
                NULL AS block_id,
                'PAGE' AS match_type,
                COALESCE(NULLIF(p.description, ''), p.title) AS snippet,
                MATCH(p.title, p.description) AGAINST(:query IN BOOLEAN MODE) * 2.0 AS score
            FROM pages p
            WHERE p.user_id = :userId
              AND p.is_deleted = false
              AND MATCH(p.title, p.description) AGAINST(:query IN BOOLEAN MODE)
    
            UNION ALL
    
            SELECT
                p.id AS page_id,
                p.title AS title,
                b.id AS block_id,
                'BLOCK' AS match_type,
                b.content AS snippet,
                MATCH(b.content) AGAINST(:query IN BOOLEAN MODE) AS score
            FROM blocks b
            JOIN pages p ON b.page_id = p.id
            WHERE p.user_id = :userId
              AND p.is_deleted = false
              AND b.is_deleted = false
              AND MATCH(b.content) AGAINST(:query IN BOOLEAN MODE)
        ) combined
    ) ranked
    WHERE ranked.rn = 1
    ORDER BY ranked.score DESC
    LIMIT :limit
    """,
            nativeQuery = true)
    List<PageSearchProjection> searchPages(@Param("userId") Long userId, @Param("query") String query, @Param("limit") int limit);
}

