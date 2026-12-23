package sri.local.smart_notes.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import sri.local.smart_notes.converter.JsonMapConverter;

import java.time.Instant;
import java.util.Map;

@Entity
@Table( name = "blocks")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Block {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "page_id",nullable = false)
    private Long pageId;
    @Column(name = "parent_block_id")
    private Long parentBlockId;
    @Column(name = "type",nullable = false, length = 32)
    @Enumerated(EnumType.STRING)
    private BlockType type = BlockType.TEXT;
    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String content;
    @Convert(converter = JsonMapConverter.class)
    @Column(name = "properties", columnDefinition = "LONGTEXT")
    private Map<String,Object> properties;
    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 1000;
    @Column(name = "is_deleted", nullable = false)
    private boolean isDeleted;
    @Column(name = "created_at", nullable = false, updatable = false)
    @CreationTimestamp
    private Instant createdAt;
    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
    @Column(name = "deleted_at")
    private Instant deletedAt;
}
