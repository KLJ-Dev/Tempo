package com.osis.tempo_backend.folder.entity;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import jakarta.persistence.*;
import com.osis.tempo_backend.member.entity.UserEntity;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "folders")
public class FolderEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // 사용자가 소유하며 Chapter는 선택적인 상위 범위이다.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private UserEntity user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "chapter_id")
    private ChapterEntity chapter;

    // 상위 Folder가 없으면 Chapter 직속 또는 사용자 루트에 위치한다.
    // DB 복합 외래키는 소유권을 보호하고 Service가 Chapter 범위와 순환을 검증한다.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_folder_id")
    private FolderEntity parentFolder;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    // JPA가 조회 결과를 객체로 생성할 때 사용하는 기본 생성자.
    protected FolderEntity() {
    }

    public FolderEntity(ChapterEntity chapter, FolderEntity parentFolder, String name, int sortOrder) {
        this(chapter.getUser(), chapter, parentFolder, name, sortOrder);
    }

    public FolderEntity(UserEntity user, ChapterEntity chapter, FolderEntity parentFolder, String name, int sortOrder) {
        this.user = user;
        this.chapter = chapter;
        this.parentFolder = parentFolder;
        this.name = name;
        this.sortOrder = sortOrder;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = this.createdAt;
    }

    public void relocate(ChapterEntity chapter, FolderEntity parent) {
        this.chapter = chapter;
        this.parentFolder = parent;
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return this.id; }
    public ChapterEntity getChapter() { return this.chapter; }
    public FolderEntity getParentFolder() { return this.parentFolder; }
    public String getName() { return this.name; }
    public int getSortOrder() { return this.sortOrder; }
    public OffsetDateTime getCreatedAt() { return this.createdAt; }
    public OffsetDateTime getUpdatedAt() { return this.updatedAt; }

    // 쓰기 트랜잭션에서 관리 상태 Entity를 변경하면 JPA가 UPDATE를 수행한다.
    public void updateName(String name) {
        this.name = name;
        this.updatedAt = OffsetDateTime.now();
    }

    public void updateSortOrder(int sortOrder) {
        this.sortOrder = sortOrder;
        this.updatedAt = OffsetDateTime.now();
    }

    public void moveTo(FolderEntity parentFolder) {
        this.parentFolder = parentFolder;
        this.updatedAt = OffsetDateTime.now();
    }
}
