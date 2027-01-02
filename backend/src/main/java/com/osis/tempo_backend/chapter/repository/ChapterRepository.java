package com.osis.tempo_backend.chapter.repository;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ChapterRepository extends JpaRepository<ChapterEntity, UUID>{

    // 통합 탐색기와 기존 CRUD의 동시 쓰기를 회원 단위로 직렬화한다.
    @Query(value = "SELECT id FROM users WHERE id = :userId FOR UPDATE", nativeQuery = true)
    UUID lockOwner(@Param("userId") UUID userId);

    // 특정 회원의 Chapter 목록을 정렬 순서대로 조회한다.
    List<ChapterEntity> findByUser_IdOrderBySortOrderAscIdAsc(UUID userId);

    // Chapter ID와 소유 회원 ID를 함께 확인한다.
    // 다른 회원의 Chapter에 접근하는 것을 방지하기 위해 사용한다.
    Optional<ChapterEntity> findByIdAndUser_Id(UUID id, UUID userId);

    // Folder 쓰기 및 Chapter 삭제는 동일 Chapter 행에 잠금을 획득하여 처리 순서를 보장한다.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from ChapterEntity c where c.id = :id and c.user.id = :userId")
    Optional<ChapterEntity> findOwnedForUpdate(@Param("id") UUID id, @Param("userId") UUID userId);
}
