package com.osis.tempo_backend.folder.repository;

import com.osis.tempo_backend.folder.entity.FolderEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

// Spring Data JPA가 인터페이스의 구현 객체를 생성한다.
public interface FolderRepository extends JpaRepository<FolderEntity, UUID> {
    List<FolderEntity> findByUser_Id(UUID userId);
    List<FolderEntity> findByChapter_IdOrderBySortOrderAscIdAsc(UUID chapterId);
    Optional<FolderEntity> findByIdAndChapter_Id(UUID id, UUID chapterId);
    List<FolderEntity> findByChapter_IdAndParentFolder_Id(UUID chapterId, UUID parentFolderId);
    List<FolderEntity> findByChapter_IdAndParentFolderIsNull(UUID chapterId);
    boolean existsByChapter_IdAndParentFolder_Id(UUID chapterId, UUID parentFolderId);
    boolean existsByChapter_Id(UUID chapterId);
}
