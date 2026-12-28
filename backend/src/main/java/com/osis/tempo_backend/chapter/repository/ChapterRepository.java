package com.osis.tempo_backend.chapter.repository;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.member.entity.UserCredentialEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ChapterRepository extends JpaRepository<ChapterEntity, UUID>{

    // 특정 회원의 Chapter 목록을 정렬 순서대로 조회한다.
    List<ChapterEntity> findByUser_IdOrderBySortOrderAsc(UUID userId);

    // Chapter ID와 소유 회원 ID를 함께 확인한다.
    // 다른 회원의 Chapter에 접근하는 것을 방지하기 위해 사용한다.
    Optional<ChapterEntity> findByIdAndUser_Id(UUID id, UUID userId);
}
