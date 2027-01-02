package com.osis.tempo_backend.chapter.service;

import com.osis.tempo_backend.chapter.dto.ChapterCreateRequest;
import com.osis.tempo_backend.chapter.dto.ChapterUpdateRequest;
import com.osis.tempo_backend.chapter.dto.ChapterResponse;
import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.chapter.repository.ChapterRepository;
import com.osis.tempo_backend.member.entity.UserEntity;
import com.osis.tempo_backend.folder.repository.FolderRepository;
import com.osis.tempo_backend.moment.repository.MomentRepository;
import com.osis.tempo_backend.member.repository.UserRepository;
import com.osis.tempo_backend.member.service.AuthService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

// Chapter 업무 로직과 회원별 소유권 검사를 담당한다.
@Service
public class ChapterService {
    // Chapter DB 접근 객체.
    private final ChapterRepository chapterRepository;
    // 하위 Folder가 존재하는 Chapter 삭제를 방지한다.
    private final FolderRepository folderRepository;
    // Chapter 직속 Moment도 삭제 전 확인한다.
    private final MomentRepository momentRepository;
    // 신규 Chapter의 소유 회원 Entity 조회 객체.
    private final UserRepository userRepository;
    // 기존 인증 서비스: 세션의 로그인 이메일로 활성 회원 UUID를 확인한다.
    private final AuthService authService;

    public ChapterService(ChapterRepository chapterRepository,
                          UserRepository userRepository, AuthService authService, FolderRepository folderRepository,
                          MomentRepository momentRepository) {
        this.chapterRepository = chapterRepository;
        this.userRepository = userRepository;
        this.authService = authService;
        this.folderRepository = folderRepository;
        this.momentRepository = momentRepository;
    }

    @Transactional(readOnly = true)
    public List<ChapterResponse> getChapters(String loginEmail) {
        UUID userId = this.currentUserId(loginEmail);
        return this.chapterRepository.findByUser_IdOrderBySortOrderAscIdAsc(userId)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public ChapterResponse getChapter(String loginEmail, UUID id) {
        return this.toResponse(this.findOwnedChapter(id, this.currentUserId(loginEmail)));
    }

    @Transactional
    public ChapterResponse createChapter(String loginEmail, ChapterCreateRequest request) {
        UUID userId = this.currentUserId(loginEmail);
        this.chapterRepository.lockOwner(userId);
        String name = this.validateName(request == null ? null : request.name());
        UserEntity user = this.userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        // 현재 마지막 순서 다음에 추가한다. 동일 순서는 UUID로 안정적으로 정렬한다.
        int last = this.chapterRepository.findByUser_IdOrderBySortOrderAscIdAsc(userId)
                .stream().mapToInt(ChapterEntity::getSortOrder).max().orElse(-1);
        if (last == Integer.MAX_VALUE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "정렬 순서 한도를 초과했습니다.");
        }
        ChapterEntity chapter = this.chapterRepository.save(new ChapterEntity(user, name, last + 1));
        return this.toResponse(chapter);
    }

    @Transactional
    public ChapterResponse updateChapter(String loginEmail, UUID id, ChapterUpdateRequest request) {
        UUID userId = this.currentUserId(loginEmail);
        this.chapterRepository.lockOwner(userId);
        ChapterEntity chapter = this.findOwnedChapter(id, userId);
        if (request == null || (request.name() == null && request.sortOrder() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "수정 항목이 없습니다.");
        }
        if (request.name() != null) {
            chapter.updateName(this.validateName(request.name()));
        }
        if (request.sortOrder() != null) {
            if (request.sortOrder() < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "정렬 순서는 0 이상이어야 합니다.");
            }
            chapter.updateSortOrder(request.sortOrder());
        }
        // JPA 변경 감지: 관리 상태 Entity의 변경은 commit 시 반영되므로 save()가 필요 없다.
        return this.toResponse(chapter);
    }

    @Transactional
    public void deleteChapter(String loginEmail, UUID id) {
        // Folder 생성/이동/삭제와 동일한 Chapter 잠금을 사용한다.
        UUID userId = this.currentUserId(loginEmail);
        this.chapterRepository.lockOwner(userId);
        ChapterEntity chapter = this.chapterRepository.findOwnedForUpdate(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Chapter를 찾을 수 없습니다."));
        if (this.folderRepository.existsByChapter_Id(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "하위 Folder가 있는 Chapter는 삭제할 수 없습니다.");
        }
        if (this.momentRepository.existsByChapter_Id(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "하위 Moment가 있는 Chapter는 삭제할 수 없습니다.");
        }
        this.chapterRepository.delete(chapter);
    }

    private UUID currentUserId(String loginEmail) {
        try {
            return this.authService.currentUser(loginEmail).id();
        } catch (AuthenticationException exception) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 회원을 찾을 수 없습니다.");
        }
    }

    private ChapterEntity findOwnedChapter(UUID id, UUID userId) {
        // 미존재와 타인 소유를 동일하게 처리하여 다른 회원의 데이터 존재 여부를 노출하지 않는다.
        return this.chapterRepository.findByIdAndUser_Id(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Chapter를 찾을 수 없습니다."));
    }

    private String validateName(String name) {
        if (name == null || name.isBlank() || name.strip().length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chapter 이름은 1~100자여야 합니다.");
        }
        return name.strip();
    }

    private ChapterResponse toResponse(ChapterEntity chapter) {
        return new ChapterResponse(chapter.getId(), chapter.getName(), chapter.getSortOrder(),
                chapter.getCreatedAt(), chapter.getUpdatedAt());
    }
}
