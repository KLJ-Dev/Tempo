package com.osis.tempo_backend.folder.service;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.chapter.repository.ChapterRepository;
import com.osis.tempo_backend.folder.dto.FolderCreateRequest;
import com.osis.tempo_backend.folder.dto.FolderUpdateRequest;
import com.osis.tempo_backend.folder.entity.FolderEntity;
import com.osis.tempo_backend.folder.repository.FolderRepository;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.entity.UserStatus;
import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.moment.repository.MomentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

// DB 없이 Service의 권한 검사, 이동, 삭제 및 입력 검증을 확인한다.
class FolderServiceTest {
    private final UUID userId = UUID.randomUUID();
    private final UUID chapterId = UUID.randomUUID();
    private final String email = "owner@example.test";
    private final ChapterRepository chapters = mock(ChapterRepository.class);
    private final FolderRepository folders = mock(FolderRepository.class);
    private final MomentRepository moments = mock(MomentRepository.class);
    private final AuthService auth = mock(AuthService.class);
    private final ChapterEntity chapter = mock(ChapterEntity.class);
    private final FolderService service = new FolderService(this.folders, this.chapters, this.auth, this.moments);

    @BeforeEach
    void setUp() {
        when(this.auth.currentUser(this.email)).thenReturn(new UserResponse(
                this.userId, this.email, "owner", null, UserStatus.ACTIVE, OffsetDateTime.now()));
        when(this.chapter.getId()).thenReturn(this.chapterId);
        when(this.chapters.findOwnedForUpdate(this.chapterId, this.userId)).thenReturn(Optional.of(this.chapter));
        when(this.chapters.findByIdAndUser_Id(this.chapterId, this.userId)).thenReturn(Optional.of(this.chapter));
    }

    private FolderEntity folder(UUID id, FolderEntity parent) {
        FolderEntity folder = mock(FolderEntity.class);
        when(folder.getId()).thenReturn(id);
        when(folder.getChapter()).thenReturn(this.chapter);
        when(folder.getParentFolder()).thenReturn(parent);
        when(this.folders.findByIdAndChapter_Id(id, this.chapterId)).thenReturn(Optional.of(folder));
        return folder;
    }

    private void expectStatus(HttpStatus status, Runnable call) {
        assertEquals(status, assertThrows(ResponseStatusException.class, call::run).getStatusCode());
    }

    @Test
    void createsRootWithTrimmedNameAndSiblingOrder() {
        FolderEntity existing = this.folder(UUID.randomUUID(), null);
        when(existing.getSortOrder()).thenReturn(3);
        when(this.folders.findByChapter_IdAndParentFolderIsNull(this.chapterId)).thenReturn(List.of(existing));
        when(this.folders.save(any(FolderEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        var result = this.service.createFolder(this.email, this.chapterId, new FolderCreateRequest("  Study  ", null));
        assertEquals("Study", result.name());
        assertEquals(4, result.sortOrder());
        assertNull(result.parentFolderId());
        verify(this.chapters).findOwnedForUpdate(this.chapterId, this.userId);
    }

    @Test
    void createsChildWithinSameChapter() {
        UUID parentId = UUID.randomUUID();
        this.folder(parentId, null);
        when(this.folders.save(any(FolderEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        var result = this.service.createFolder(this.email, this.chapterId, new FolderCreateRequest("Java", parentId));
        assertEquals(parentId, result.parentFolderId());
        assertEquals(0, result.sortOrder());
    }

    @Test
    void rejectsUnownedChapterBeforeFolderQuery() {
        UUID other = UUID.randomUUID();
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.getFolders(this.email, other));
        this.expectStatus(HttpStatus.NOT_FOUND, () ->
                this.service.createFolder(this.email, other, new FolderCreateRequest("X", null)));
        verifyNoInteractions(this.folders);
    }

    @Test
    void rejectsParentFromAnotherChapterOrMissing() {
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.createFolder(this.email, this.chapterId,
                new FolderCreateRequest("X", UUID.randomUUID())));
        verify(this.folders, never()).save(any());
    }

    @Test
    void rejectsSelfAndDescendantAsParent() {
        UUID id = UUID.randomUUID();
        FolderEntity parent = this.folder(id, null);
        UUID childId = UUID.randomUUID();
        this.folder(childId, parent);
        this.expectStatus(HttpStatus.BAD_REQUEST, () -> this.service.updateFolder(this.email, this.chapterId, id,
                new FolderUpdateRequest(null, null, id, null)));
        this.expectStatus(HttpStatus.BAD_REQUEST, () -> this.service.updateFolder(this.email, this.chapterId, id,
                new FolderUpdateRequest(null, null, childId, null)));
        verify(parent, never()).moveTo(any());
    }

    @Test
    void movesChildToRootAndUsesNextOrder() {
        UUID id = UUID.randomUUID();
        FolderEntity parent = this.folder(UUID.randomUUID(), null);
        FolderEntity child = this.folder(id, parent);
        when(parent.getSortOrder()).thenReturn(2);
        when(this.folders.findByChapter_IdAndParentFolderIsNull(this.chapterId)).thenReturn(List.of(parent));
        this.service.updateFolder(this.email, this.chapterId, id,
                new FolderUpdateRequest(null, null, null, true));
        verify(child).moveTo(null);
        verify(child).updateSortOrder(3);
    }

    @Test
    void updatesNameAndOrderWithoutMoving() {
        UUID id = UUID.randomUUID();
        FolderEntity folder = this.folder(id, null);
        this.service.updateFolder(this.email, this.chapterId, id,
                new FolderUpdateRequest("Updated", 5, null, null));
        verify(folder).updateName("Updated");
        verify(folder).updateSortOrder(5);
        verify(folder, never()).moveTo(any());
    }

    @Test
    void protectsNonEmptyFolderAndDeletesLeaf() {
        UUID id = UUID.randomUUID();
        FolderEntity folder = this.folder(id, null);
        when(this.folders.existsByChapter_IdAndParentFolder_Id(this.chapterId, id)).thenReturn(true, false);
        this.expectStatus(HttpStatus.CONFLICT, () -> this.service.deleteFolder(this.email, this.chapterId, id));
        verify(this.folders, never()).delete(any());
        this.service.deleteFolder(this.email, this.chapterId, id);
        verify(this.folders).delete(folder);
    }

    @Test
    void rejectsInvalidInput() {
        this.expectStatus(HttpStatus.BAD_REQUEST, () -> this.service.createFolder(this.email, this.chapterId,
                new FolderCreateRequest(" ", null)));
        UUID id = UUID.randomUUID();
        this.folder(id, null);
        this.expectStatus(HttpStatus.BAD_REQUEST, () -> this.service.updateFolder(this.email, this.chapterId, id,
                new FolderUpdateRequest(null, -1, null, null)));
        this.expectStatus(HttpStatus.BAD_REQUEST, () -> this.service.updateFolder(this.email, this.chapterId, id,
                new FolderUpdateRequest(null, null, UUID.randomUUID(), true)));
    }

    @Test
    void scopesSingleFolderReadAndDeleteToChapter() {
        UUID missing = UUID.randomUUID();
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.getFolder(this.email, this.chapterId, missing));
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.deleteFolder(this.email, this.chapterId, missing));
        verify(this.folders, never()).delete(any());
    }

    @Test
    void protectsFolderContainingMoment() {
        UUID id = UUID.randomUUID();
        this.folder(id, null);
        when(this.moments.existsByChapter_IdAndFolder_Id(this.chapterId, id)).thenReturn(true);
        this.expectStatus(HttpStatus.CONFLICT, () -> this.service.deleteFolder(this.email, this.chapterId, id));
        verify(this.folders, never()).delete(any());
    }
}
