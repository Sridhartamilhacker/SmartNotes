package sri.local.smart_notes.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "pages")
@Getter
@Setter
@EqualsAndHashCode(onlyExplicitlyIncluded = true)
@NoArgsConstructor
@AllArgsConstructor
public class Page {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId = 1L;
    @Column(name = "parent_id")
    private Long parentId;
    @Column(name = "title", nullable = false)
    private String title = "Untitled";
    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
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

    @ManyToMany
    @JoinTable(name = "page_tags",
            joinColumns = @JoinColumn(name = "page_id") ,
            inverseJoinColumns = @JoinColumn(name = "tag_id")
            )
    private Set<Tag> tags = new HashSet<>();
}
