package sri.local.smart_notes.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import sri.local.smart_notes.model.Block;
import sri.local.smart_notes.model.dto.BlockResponse;

import java.util.List;

public interface BlockRepository extends JpaRepository<Block, Long> {
    @Query("""
    select new sri.local.smart_notes.model.dto.BlockResponse(
     b.id, b.parentBlockId,b.type,b.content,b.sortOrder,b.createdAt,b.updatedAt
    )
    from Block b
    where b.pageId = ?1 and b.isDeleted = false
    order by b.sortOrder asc
""")
    List<BlockResponse> findAllByPageId(Long pageId);
}
