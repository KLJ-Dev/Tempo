package com.osis.tempo_backend.folder.controller;

import com.osis.tempo_backend.folder.dto.FolderCreateRequest;
import com.osis.tempo_backend.folder.dto.FolderResponse;
import com.osis.tempo_backend.folder.dto.FolderUpdateRequest;
import com.osis.tempo_backend.folder.service.FolderService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

// HTTP 요청을 FolderService에 전달한다. Authentication은 Spring Security가 세션에서 복원한다.
@RestController
@RequestMapping("/api/chapters/{chapterId}/folders")
public class FolderController {
    private final FolderService folderService;

    public FolderController(FolderService folderService) {
        this.folderService = folderService;
    }

    @GetMapping
    public List<FolderResponse> getFolders(Authentication authentication, @PathVariable UUID chapterId) {
        return this.folderService.getFolders(authentication.getName(), chapterId);
    }

    @GetMapping("/{id}")
    public FolderResponse getFolder(Authentication authentication, @PathVariable UUID chapterId, @PathVariable UUID id) {
        return this.folderService.getFolder(authentication.getName(), chapterId, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FolderResponse createFolder(Authentication authentication, @PathVariable UUID chapterId,
                                       @RequestBody FolderCreateRequest request) {
        return this.folderService.createFolder(authentication.getName(), chapterId, request);
    }

    @PatchMapping("/{id}")
    public FolderResponse updateFolder(Authentication authentication, @PathVariable UUID chapterId,
                                       @PathVariable UUID id, @RequestBody FolderUpdateRequest request) {
        return this.folderService.updateFolder(authentication.getName(), chapterId, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteFolder(Authentication authentication, @PathVariable UUID chapterId, @PathVariable UUID id) {
        this.folderService.deleteFolder(authentication.getName(), chapterId, id);
    }
}
