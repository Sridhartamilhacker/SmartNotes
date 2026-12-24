package sri.local.smart_notes.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import sri.local.smart_notes.model.Block;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface BlockRepository extends JpaRepository<Block, Long> {

    List<Block> findAllByPageIdAndIsDeletedFalseOrderBySortOrderAsc(Long pageId);
    @Query(value = """
    WITH RECURSIVE tree AS (
            SELECT id FROM blocks
            WHERE id = :blockId AND page_id = :pageId AND is_deleted = false
            UNION ALL
            SELECT b.id FROM blocks b
            JOIN tree t ON b.parent_block_id = t.id
            WHERE b.is_deleted = false
        )
        SELECT id FROM tree
    """, nativeQuery = true)
    List<Long> findAllChildBlockId(@Param("blockId") Long blockId, @Param("pageId") Long pageId);
    Optional<Block> findByIdAndPageIdAndIsDeletedFalse(Long id, Long pageId);
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
        UPDATE Block b
        SET b.isDeleted = true, b.deletedAt = :now
        WHERE b.id IN :blockId AND b.pageId = :pageId AND b.isDeleted = false
""")
    int softDeleteByBlockIds( @Param("pageId") Long pageId, @Param("blockId") List<Long> blockId , @Param("now") Instant deletedAt);
    boolean existsByIdAndPageIdAndIsDeletedFalse(Long id, Long pageId);
}
