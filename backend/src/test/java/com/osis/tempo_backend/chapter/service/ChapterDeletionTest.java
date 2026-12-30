package com.osis.tempo_backend.chapter.service;

import com.osis.tempo_backend.chapter.entity.ChapterEntity;
import com.osis.tempo_backend.chapter.repository.ChapterRepository;
import com.osis.tempo_backend.folder.repository.FolderRepository;
import com.osis.tempo_backend.member.dto.user.UserResponse;
import com.osis.tempo_backend.member.entity.UserStatus;
import com.osis.tempo_backend.member.repository.UserRepository;
import com.osis.tempo_backend.member.service.AuthService;
import com.osis.tempo_backend.moment.repository.MomentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class ChapterDeletionTest {
    @Test
    void protectsChapterContainingDirectMomentAndDeletesEmptyChapter() {
        UUID chapterId = UUID.randomUUID(), userId = UUID.randomUUID();
        String email = "owner@example.test";
        ChapterRepository chapters = mock(ChapterRepository.class);
        FolderRepository folders = mock(FolderRepository.class);
        MomentRepository moments = mock(MomentRepository.class);
        AuthService auth = mock(AuthService.class);
        ChapterEntity chapter = mock(ChapterEntity.class);
        ChapterService service = new ChapterService(chapters, mock(UserRepository.class), auth, folders, moments);
        when(auth.currentUser(email)).thenReturn(new UserResponse(userId, email, "owner", null, UserStatus.ACTIVE, OffsetDateTime.now()));
        when(chapters.findOwnedForUpdate(chapterId, userId)).thenReturn(Optional.of(chapter));
        when(moments.existsByChapter_Id(chapterId)).thenReturn(true, false);

        assertEquals(HttpStatus.CONFLICT,
                assertThrows(ResponseStatusException.class, () -> service.deleteChapter(email, chapterId)).getStatusCode());
        verify(chapters, never()).delete(any());
        service.deleteChapter(email, chapterId);
        verify(chapters).delete(chapter);
        verify(chapters, times(2)).findOwnedForUpdate(chapterId, userId);
    }
}
