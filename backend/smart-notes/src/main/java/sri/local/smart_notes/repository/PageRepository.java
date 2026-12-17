package sri.local.smart_notes.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import sri.local.smart_notes.model.Page;
import sri.local.smart_notes.model.dto.PageResponse;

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
}

