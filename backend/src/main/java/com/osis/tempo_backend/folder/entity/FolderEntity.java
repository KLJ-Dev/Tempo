package com.osis.tempo_backend.folder.entity;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "folders")
public class FolderEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Folder는 반드시 하나의 Chapter에 소속된다.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chapter_id", nullable = false, updatable = false)
    private ChapterEntity chapter;

    // 상위 Folder가 없으면 Chapter의 바로 아래에 위치한다.
    // DB의 복합 외래키와 Service가 동일 Chapter 소속을 검증한다.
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
        this.chapter = chapter;
        this.parentFolder = parentFolder;
        this.name = name;
        this.sortOrder = sortOrder;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = this.createdAt;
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
