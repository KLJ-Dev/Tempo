package com.osis.tempo_backend.moment.repository;

import com.osis.tempo_backend.moment.entity.MomentEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

// Spring Data JPA가 조회 메서드를 구현하는 Repository Bean.
public interface MomentRepository extends JpaRepository<MomentEntity, UUID> {
    List<MomentEntity> findByUser_Id(UUID userId);
    List<MomentEntity> findByChapter_IdOrderBySortOrderAscIdAsc(UUID chapterId);
    Optional<MomentEntity> findByIdAndChapter_Id(UUID id, UUID chapterId);
    List<MomentEntity> findByChapter_IdAndFolder_Id(UUID chapterId, UUID folderId);
    List<MomentEntity> findByChapter_IdAndFolderIsNull(UUID chapterId);
    boolean existsByChapter_IdAndFolder_Id(UUID chapterId, UUID folderId);
    boolean existsByChapter_Id(UUID chapterId);
}
