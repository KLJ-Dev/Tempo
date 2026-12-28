package com.osis.tempo_backend.chapter.controller;

import com.osis.tempo_backend.chapter.dto.ChapterCreateRequest;
import com.osis.tempo_backend.chapter.dto.ChapterUpdateRequest;
import com.osis.tempo_backend.chapter.dto.ChapterResponse;
import com.osis.tempo_backend.chapter.service.ChapterService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

// HTTP 요청을 ChapterService에 전달한다. 인증 객체는 Spring Security가 세션에서 복원한다.
@RestController
@RequestMapping("/api/chapters")
public class ChapterController {
    // Chapter CRUD 및 소유권 확인을 담당하는 서비스.
    private final ChapterService chapterService;

    public ChapterController(ChapterService chapterService) {
        this.chapterService = chapterService;
    }

    @GetMapping
    public List<ChapterResponse> getChapters(Authentication authentication) {
        return this.chapterService.getChapters(authentication.getName());
    }

    @GetMapping("/{id}")
    public ChapterResponse getChapter(Authentication authentication, @PathVariable UUID id) {
        return this.chapterService.getChapter(authentication.getName(), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ChapterResponse createChapter(Authentication authentication, @RequestBody ChapterCreateRequest request) {
        // 클라이언트의 userId가 아니라 서버 인증 객체의 로그인 이메일을 전달한다.
        return this.chapterService.createChapter(authentication.getName(), request);
    }

    @PatchMapping("/{id}")
    public ChapterResponse updateChapter(Authentication authentication, @PathVariable UUID id,
                                         @RequestBody ChapterUpdateRequest request) {
        return this.chapterService.updateChapter(authentication.getName(), id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteChapter(Authentication authentication, @PathVariable UUID id) {
        this.chapterService.deleteChapter(authentication.getName(), id);
    }
}
