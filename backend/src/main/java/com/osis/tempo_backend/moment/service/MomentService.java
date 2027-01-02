package com.osis.tempo_backend.moment.service;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.chapter.repository.ChapterRepository;
import com.osis.tempo_backend.folder.entity.FolderEntity;
import com.osis.tempo_backend.folder.repository.FolderRepository;
import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.moment.dto.MomentCreateRequest;
import com.osis.tempo_backend.moment.dto.MomentResponse;
import com.osis.tempo_backend.moment.dto.MomentUpdateRequest;
import com.osis.tempo_backend.moment.entity.MomentEntity;
import com.osis.tempo_backend.moment.repository.MomentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

// Moment 업무 로직과 소유권 확인을 담당하는 Spring Bean.
@Service
public class MomentService {
    private final MomentRepository momentRepository; // Moment DB 접근
    private final FolderRepository folderRepository; // 같은 Chapter의 Folder 검증
    private final ChapterRepository chapterRepository; // 소유권 조회 및 쓰기 잠금
    private final AuthService authService; // 인증 이메일로 활성 회원 확인

    public MomentService(MomentRepository momentRepository, FolderRepository folderRepository,
                         ChapterRepository chapterRepository, AuthService authService) {
        this.momentRepository = momentRepository;
        this.folderRepository = folderRepository;
        this.chapterRepository = chapterRepository;
        this.authService = authService;
    }

    @Transactional(readOnly = true)
    public List<MomentResponse> getMoments(String loginEmail, UUID chapterId) {
        this.findOwnedChapter(loginEmail, chapterId, false);
        return this.momentRepository.findByChapter_IdOrderBySortOrderAscIdAsc(chapterId)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public MomentResponse getMoment(String loginEmail, UUID chapterId, UUID id) {
        this.findOwnedChapter(loginEmail, chapterId, false);
        return this.toResponse(this.findMoment(chapterId, id));
    }

    @Transactional
    public MomentResponse createMoment(String loginEmail, UUID chapterId, MomentCreateRequest request) {
        // Folder 쓰기 및 Chapter 삭제와 동일한 잠금을 획득하며, 같은 Chapter의 변경을 직렬화한다.
        ChapterEntity chapter = this.findOwnedChapter(loginEmail, chapterId, true);
        String title = this.validateTitle(request == null ? null : request.title());
        FolderEntity folder = request.folderId() == null ? null : this.findFolder(chapterId, request.folderId());
        MomentEntity moment = new MomentEntity(chapter, folder, title, this.nextSortOrder(chapterId, folder));
        return this.toResponse(this.momentRepository.save(moment));
    }

    @Transactional
    public MomentResponse updateMoment(String loginEmail, UUID chapterId, UUID id, MomentUpdateRequest request) {
        this.findOwnedChapter(loginEmail, chapterId, true);
        MomentEntity moment = this.findMoment(chapterId, id);
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "수정 항목이 없습니다.");
        }
        boolean root = Boolean.TRUE.equals(request.moveToRoot());
        boolean move = root || request.folderId() != null;
        if (root && request.folderId() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Folder와 루트 이동을 함께 지정할 수 없습니다.");
        }
        if (!move && request.title() == null && request.sortOrder() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "수정 항목이 없습니다.");
        }
        if (request.sortOrder() != null && request.sortOrder() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "정렬 순서는 0 이상이어야 합니다.");
        }
        String title = request.title() == null ? null : this.validateTitle(request.title());
        if (move) {
            FolderEntity folder = root ? null : this.findFolder(chapterId, request.folderId());
            UUID oldFolderId = moment.getFolder() == null ? null : moment.getFolder().getId();
            UUID newFolderId = folder == null ? null : folder.getId();
            if (!Objects.equals(oldFolderId, newFolderId)) {
                int sortOrder = request.sortOrder() == null
                        ? this.nextSortOrder(chapterId, folder) : request.sortOrder();
                moment.moveTo(folder);
                if (request.sortOrder() == null) moment.updateSortOrder(sortOrder);
            }
        }
        if (title != null) moment.updateTitle(title);
        if (request.sortOrder() != null) moment.updateSortOrder(request.sortOrder());
        // JPA 변경 감지가 관리 상태의 Entity를 저장하므로 save를 다시 호출하지 않는다.
        return this.toResponse(moment);
    }

    @Transactional
    public void deleteMoment(String loginEmail, UUID chapterId, UUID id) {
        this.findOwnedChapter(loginEmail, chapterId, true);
        // 아직 Template이 없는 단계이다. Template 도입 시 하위 삭제 정책을 확장한다.
        this.momentRepository.delete(this.findMoment(chapterId, id));
    }

    private ChapterEntity findOwnedChapter(String loginEmail, UUID chapterId, boolean write) {
        UUID userId;
        try {
            userId = this.authService.currentUser(loginEmail).id();
        } catch (AuthenticationException exception) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 회원을 찾을 수 없습니다.");
        }
        if (write) this.chapterRepository.lockOwner(userId);
        return (write ? this.chapterRepository.findOwnedForUpdate(chapterId, userId)
                : this.chapterRepository.findByIdAndUser_Id(chapterId, userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Chapter를 찾을 수 없습니다."));
    }

    private MomentEntity findMoment(UUID chapterId, UUID id) {
        return this.momentRepository.findByIdAndChapter_Id(id, chapterId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Moment를 찾을 수 없습니다."));
    }

    private FolderEntity findFolder(UUID chapterId, UUID folderId) {
        return this.folderRepository.findByIdAndChapter_Id(folderId, chapterId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Folder를 찾을 수 없습니다."));
    }

    private int nextSortOrder(UUID chapterId, FolderEntity folder) {
        List<MomentEntity> siblings = folder == null
                ? this.momentRepository.findByChapter_IdAndFolderIsNull(chapterId)
                : this.momentRepository.findByChapter_IdAndFolder_Id(chapterId, folder.getId());
        int last = siblings.stream().mapToInt(MomentEntity::getSortOrder).max().orElse(-1);
        if (last == Integer.MAX_VALUE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "정렬 순서 한도를 초과했습니다.");
        }
        return last + 1;
    }

    private String validateTitle(String title) {
        if (title == null || title.isBlank() || title.strip().length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Moment 제목은 1~100자여야 합니다.");
        }
        return title.strip();
    }

    private MomentResponse toResponse(MomentEntity moment) {
        UUID folderId = moment.getFolder() == null ? null : moment.getFolder().getId();
        return new MomentResponse(moment.getId(), moment.getChapter().getId(), folderId,
                moment.getTitle(), moment.getSortOrder(), moment.getCreatedAt(), moment.getUpdatedAt());
    }
}
