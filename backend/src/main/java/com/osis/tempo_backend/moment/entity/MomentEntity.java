package com.osis.tempo_backend.moment.entity;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.folder.entity.FolderEntity;
import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "moments")
public class MomentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Moment는 반드시 하나의 Chapter에 속한다.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chapter_id", nullable = false, updatable = false)
    private ChapterEntity chapter;

    // Folder가 null이면 Chapter 직속 Moment이다. 같은 Chapter의 Folder만 허용한다.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "folder_id")
    private FolderEntity folder;

    @Column(name = "title", nullable = false, length = 100)
    private String title;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    // JPA 내부 객체 생성용.
    protected MomentEntity() {}

    public MomentEntity(ChapterEntity chapter, FolderEntity folder, String title, int sortOrder) {
        this.chapter = chapter;
        this.folder = folder;
        this.title = title;
        this.sortOrder = sortOrder;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = this.createdAt;
    }

    public UUID getId() { return this.id; }
    public ChapterEntity getChapter() { return this.chapter; }
    public FolderEntity getFolder() { return this.folder; }
    public String getTitle() { return this.title; }
    public int getSortOrder() { return this.sortOrder; }
    public OffsetDateTime getCreatedAt() { return this.createdAt; }
    public OffsetDateTime getUpdatedAt() { return this.updatedAt; }

    // 관리 상태 Entity 변경은 트랜잭션 commit 시 JPA 변경 감지로 저장된다.
    public void updateTitle(String title) {
        this.title = title;
        this.updatedAt = OffsetDateTime.now();
    }

    public void updateSortOrder(int sortOrder) {
        this.sortOrder = sortOrder;
        this.updatedAt = OffsetDateTime.now();
    }

    public void moveTo(FolderEntity folder) {
        this.folder = folder;
        this.updatedAt = OffsetDateTime.now();
    }
}
