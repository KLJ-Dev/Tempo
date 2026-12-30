package com.osis.tempo_backend.moment.service;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.chapter.repository.ChapterRepository;
import com.osis.tempo_backend.folder.entity.FolderEntity;
import com.osis.tempo_backend.folder.repository.FolderRepository;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.entity.UserStatus;
import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.moment.dto.MomentCreateRequest;
import com.osis.tempo_backend.moment.dto.MomentUpdateRequest;
import com.osis.tempo_backend.moment.entity.MomentEntity;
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

class MomentServiceTest {
    private final UUID userId = UUID.randomUUID();
    private final UUID chapterId = UUID.randomUUID();
    private final String email = "owner@example.test";
    private final MomentRepository moments = mock(MomentRepository.class);
    private final ChapterRepository chapters = mock(ChapterRepository.class);
    private final FolderRepository folders = mock(FolderRepository.class);
    private final AuthService auth = mock(AuthService.class);
    private final ChapterEntity chapter = mock(ChapterEntity.class);
    private final MomentService service = new MomentService(this.moments, this.folders, this.chapters, this.auth);

    @BeforeEach
    void setUp() {
        when(this.auth.currentUser(this.email)).thenReturn(new UserResponse(
                this.userId, this.email, "owner", null, UserStatus.ACTIVE, OffsetDateTime.now()));
        when(this.chapter.getId()).thenReturn(this.chapterId);
        when(this.chapters.findOwnedForUpdate(this.chapterId, this.userId)).thenReturn(Optional.of(this.chapter));
        when(this.chapters.findByIdAndUser_Id(this.chapterId, this.userId)).thenReturn(Optional.of(this.chapter));
    }

    private MomentEntity moment(UUID id, FolderEntity folder) {
        MomentEntity moment = mock(MomentEntity.class);
        when(moment.getId()).thenReturn(id);
        when(moment.getChapter()).thenReturn(this.chapter);
        when(moment.getFolder()).thenReturn(folder);
        when(this.moments.findByIdAndChapter_Id(id, this.chapterId)).thenReturn(Optional.of(moment));
        return moment;
    }

    private FolderEntity folder(UUID id) {
        FolderEntity folder = mock(FolderEntity.class);
        when(folder.getId()).thenReturn(id);
        when(this.folders.findByIdAndChapter_Id(id, this.chapterId)).thenReturn(Optional.of(folder));
        return folder;
    }

    private void expectStatus(HttpStatus status, Runnable call) {
        assertEquals(status, assertThrows(ResponseStatusException.class, call::run).getStatusCode());
    }

    @Test
    void createsDirectMomentWithTitleAndOrder() {
        MomentEntity sibling = this.moment(UUID.randomUUID(), null);
        when(sibling.getSortOrder()).thenReturn(3);
        when(this.moments.findByChapter_IdAndFolderIsNull(this.chapterId)).thenReturn(List.of(sibling));
        when(this.moments.save(any(MomentEntity.class))).thenAnswer(call -> call.getArgument(0));
        var result = this.service.createMoment(this.email, this.chapterId, new MomentCreateRequest(" Study ", null));
        assertEquals("Study", result.title());
        assertEquals(4, result.sortOrder());
        assertNull(result.folderId());
        verify(this.chapters).findOwnedForUpdate(this.chapterId, this.userId);
    }

    @Test
    void createsMomentInsideFolder() {
        UUID folderId = UUID.randomUUID();
        this.folder(folderId);
        when(this.moments.save(any(MomentEntity.class))).thenAnswer(call -> call.getArgument(0));
        var result = this.service.createMoment(this.email, this.chapterId, new MomentCreateRequest("Study", folderId));
        assertEquals(folderId, result.folderId());
        assertEquals(0, result.sortOrder());
    }

    @Test
    void listsOwnedMoments() {
        UUID id = UUID.randomUUID();
        MomentEntity moment = this.moment(id, null);
        when(this.moments.findByChapter_IdOrderBySortOrderAscIdAsc(this.chapterId)).thenReturn(List.of(moment));
        assertEquals(id, this.service.getMoments(this.email, this.chapterId).getFirst().id());
    }

    @Test
    void rejectsUnownedChapterBeforeMomentOrFolderLookup() {
        UUID other = UUID.randomUUID();
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.getMoments(this.email, other));
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.createMoment(this.email, other, new MomentCreateRequest("X", null)));
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.deleteMoment(this.email, other, UUID.randomUUID()));
        verifyNoInteractions(this.moments, this.folders);
    }

    @Test
    void rejectsFolderOutsideChapterOnCreateAndMove() {
        UUID other = UUID.randomUUID();
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.createMoment(this.email, this.chapterId, new MomentCreateRequest("X", other)));
        UUID id = UUID.randomUUID();
        MomentEntity moment = this.moment(id, null);
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.updateMoment(this.email, this.chapterId, id,
                new MomentUpdateRequest(null, null, other, null)));
        verify(moment, never()).moveTo(any());
        verify(this.moments, never()).save(any());
    }

    @Test
    void movesToRootAndAppendsOrder() {
        UUID id = UUID.randomUUID();
        MomentEntity moment = this.moment(id, this.folder(UUID.randomUUID()));
        this.service.updateMoment(this.email, this.chapterId, id, new MomentUpdateRequest(null, null, null, true));
        verify(moment).moveTo(null);
        verify(moment).updateSortOrder(0);
    }

    @Test
    void movesToAnotherFolderAndUpdatesTitle() {
        UUID id = UUID.randomUUID(), folderId = UUID.randomUUID();
        MomentEntity moment = this.moment(id, null);
        FolderEntity folder = this.folder(folderId);
        this.service.updateMoment(this.email, this.chapterId, id, new MomentUpdateRequest("New", 2, folderId, null));
        verify(moment).moveTo(folder);
        verify(moment).updateTitle("New");
        verify(moment, atLeastOnce()).updateSortOrder(2);
    }

    @Test
    void rejectsWrongInputAndMissingMoment() {
        UUID id = UUID.randomUUID();
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.getMoment(this.email, this.chapterId, id));
        this.moment(id, null);
        this.expectStatus(HttpStatus.BAD_REQUEST, () -> this.service.createMoment(this.email, this.chapterId, new MomentCreateRequest(" ", null)));
        this.expectStatus(HttpStatus.BAD_REQUEST, () -> this.service.updateMoment(this.email, this.chapterId, id, new MomentUpdateRequest(null, -1, null, null)));
        this.expectStatus(HttpStatus.BAD_REQUEST, () -> this.service.updateMoment(this.email, this.chapterId, id, new MomentUpdateRequest(null, null, UUID.randomUUID(), true)));
    }

    @Test
    void deletesOwnedMomentOnly() {
        UUID id = UUID.randomUUID();
        MomentEntity moment = this.moment(id, null);
        this.service.deleteMoment(this.email, this.chapterId, id);
        verify(this.moments).delete(moment);
        this.expectStatus(HttpStatus.NOT_FOUND, () -> this.service.deleteMoment(this.email, this.chapterId, UUID.randomUUID()));
        verify(this.moments, times(1)).delete(any());
    }
}
