package com.osis.tempo_backend.chapter.entity;

import com.osis.tempo_backend.member.entity.UserEntity;
import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "chapters")
public class ChapterEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Chapter의 소유 회원을 참조한다.
    // 여러 Chapter가 한 회원에게 소속되는 N:1 관계이다.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    // JPA가 내부적으로 객체를 생성할 때 사용하는 생성자.
    protected ChapterEntity() {
    }

    // 신규 Chapter를 생성할 때 사용하는 생성자.
    public ChapterEntity(UserEntity user, String name, int sortOrder) {
        this.user = user;
        this.name = name;
        this.sortOrder = sortOrder;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = this.createdAt;
    }

    public UserEntity getUser() { return this.user; }
    public UUID getId() { return this.id; }
    public String getName() { return this.name; }
    public int getSortOrder() { return this.sortOrder; }
    public OffsetDateTime getCreatedAt() { return this.createdAt; }
    public OffsetDateTime getUpdatedAt() { return this.updatedAt; }

    // 관리 상태의 Entity를 변경하면 쓰기 트랜잭션에서 JPA가 UPDATE를 수행한다.
    public void updateName(String name) {
        this.name = name;
        this.updatedAt = OffsetDateTime.now();
    }

    public void updateSortOrder(int sortOrder) {
        this.sortOrder = sortOrder;
        this.updatedAt = OffsetDateTime.now();
    }
}
