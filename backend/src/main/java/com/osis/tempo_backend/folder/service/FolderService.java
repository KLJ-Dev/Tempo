package com.osis.tempo_backend.folder.service;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.chapter.repository.ChapterRepository;
import com.osis.tempo_backend.folder.dto.FolderCreateRequest;
import com.osis.tempo_backend.folder.dto.FolderResponse;
import com.osis.tempo_backend.folder.dto.FolderUpdateRequest;
import com.osis.tempo_backend.folder.entity.FolderEntity;
import com.osis.tempo_backend.folder.repository.FolderRepository;
import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.moment.repository.MomentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

// Folder 업무 로직 및 Chapter 소유권을 검증하는 Spring Bean.
@Service
public class FolderService {
    private final FolderRepository folderRepository; // Folder DB 조회·저장
    private final ChapterRepository chapterRepository; // Chapter 소유권 조회·잠금
    private final MomentRepository momentRepository; // 하위 Moment 보호
    private final AuthService authService; // 세션의 이메일로 활성 사용자 조회

    public FolderService(FolderRepository folderRepository, ChapterRepository chapterRepository,
                         AuthService authService, MomentRepository momentRepository) {
        this.folderRepository = folderRepository;
        this.chapterRepository = chapterRepository;
        this.authService = authService;
        this.momentRepository = momentRepository;
    }

    @Transactional(readOnly = true)
    public List<FolderResponse> getFolders(String loginEmail, UUID chapterId) {
        this.findOwnedChapter(loginEmail, chapterId, false);
        return this.folderRepository.findByChapter_IdOrderBySortOrderAscIdAsc(chapterId)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public FolderResponse getFolder(String loginEmail, UUID chapterId, UUID id) {
        this.findOwnedChapter(loginEmail, chapterId, false);
        return this.toResponse(this.findFolder(chapterId, id));
    }

    @Transactional
    public FolderResponse createFolder(String loginEmail, UUID chapterId, FolderCreateRequest request) {
        // Chapter 행 잠금을 먼저 획득하여 같은 Chapter의 트리 변경을 직렬화한다.
        ChapterEntity chapter = this.findOwnedChapter(loginEmail, chapterId, true);
        String name = this.validateName(request == null ? null : request.name());
        FolderEntity parent = request.parentFolderId() == null ? null
                : this.findFolder(chapterId, request.parentFolderId());
        FolderEntity folder = new FolderEntity(chapter, parent, name, this.nextSortOrder(chapterId, parent));
        return this.toResponse(this.folderRepository.save(folder));
    }

    @Transactional
    public FolderResponse updateFolder(String loginEmail, UUID chapterId, UUID id, FolderUpdateRequest request) {
        this.findOwnedChapter(loginEmail, chapterId, true);
        FolderEntity folder = this.findFolder(chapterId, id);
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "수정 항목이 없습니다.");
        }
        boolean root = Boolean.TRUE.equals(request.moveToRoot());
        boolean move = root || request.parentFolderId() != null;
        if (root && request.parentFolderId() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "상위 Folder와 루트 이동을 함께 지정할 수 없습니다.");
        }
        if (!move && request.name() == null && request.sortOrder() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "수정 항목이 없습니다.");
        }
        if (request.sortOrder() != null && request.sortOrder() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "정렬 순서는 0 이상이어야 합니다.");
        }
        String name = request.name() == null ? null : this.validateName(request.name());
        if (move) {
            FolderEntity parent = root ? null : this.findFolder(chapterId, request.parentFolderId());
            this.validateParent(id, parent);
            UUID oldParentId = folder.getParentFolder() == null ? null : folder.getParentFolder().getId();
            UUID newParentId = parent == null ? null : parent.getId();
            if (!java.util.Objects.equals(oldParentId, newParentId)) {
                // 이동 시 별도 순서를 지정하지 않으면 새 부모의 마지막에 배치한다.
                int sortOrder = request.sortOrder() == null
                        ? this.nextSortOrder(chapterId, parent) : request.sortOrder();
                folder.moveTo(parent);
                folder.updateSortOrder(sortOrder);
            }
        }
        if (name != null) {
            folder.updateName(name);
        }
        if (request.sortOrder() != null) {
            folder.updateSortOrder(request.sortOrder());
        }
        // 관리 상태 Entity의 변경은 트랜잭션 commit 시 반영한다.
        return this.toResponse(folder);
    }

    @Transactional
    public void deleteFolder(String loginEmail, UUID chapterId, UUID id) {
        this.findOwnedChapter(loginEmail, chapterId, true);
        FolderEntity folder = this.findFolder(chapterId, id);
        if (this.folderRepository.existsByChapter_IdAndParentFolder_Id(chapterId, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "하위 Folder가 있는 Folder는 삭제할 수 없습니다.");
        }
        if (this.momentRepository.existsByChapter_IdAndFolder_Id(chapterId, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "하위 Moment가 있는 Folder는 삭제할 수 없습니다.");
        }
        this.folderRepository.delete(folder);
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

    private FolderEntity findFolder(UUID chapterId, UUID id) {
        // 다른 Chapter의 Folder ID와 미존재 ID를 동일 404로 처리한다.
        return this.folderRepository.findByIdAndChapter_Id(id, chapterId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Folder를 찾을 수 없습니다."));
    }

    private void validateParent(UUID id, FolderEntity parent) {
        // 후보 부모에서 루트까지 올라가며 자기 자신이나 기존 순환이 있는지 검사한다.
        Set<UUID> visited = new HashSet<>();
        FolderEntity current = parent;
        while (current != null) {
            UUID currentId = current.getId();
            if (id.equals(currentId) || !visited.add(currentId)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Folder 순환 참조는 허용되지 않습니다.");
            }
            current = current.getParentFolder();
        }
    }

    private int nextSortOrder(UUID chapterId, FolderEntity parent) {
        List<FolderEntity> siblings = parent == null
                ? this.folderRepository.findByChapter_IdAndParentFolderIsNull(chapterId)
                : this.folderRepository.findByChapter_IdAndParentFolder_Id(chapterId, parent.getId());
        int last = siblings.stream().mapToInt(FolderEntity::getSortOrder).max().orElse(-1);
        if (last == Integer.MAX_VALUE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "정렬 순서 한도를 초과했습니다.");
        }
        return last + 1;
    }

    private String validateName(String name) {
        if (name == null || name.isBlank() || name.strip().length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Folder 이름은 1~100자여야 합니다.");
        }
        return name.strip();
    }

    private FolderResponse toResponse(FolderEntity folder) {
        UUID parentFolderId = folder.getParentFolder() == null ? null : folder.getParentFolder().getId();
        return new FolderResponse(folder.getId(), folder.getChapter().getId(), parentFolderId,
                folder.getName(), folder.getSortOrder(), folder.getCreatedAt(), folder.getUpdatedAt());
    }
}
