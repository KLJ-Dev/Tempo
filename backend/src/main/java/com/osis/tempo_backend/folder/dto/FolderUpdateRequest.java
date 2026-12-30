package com.osis.tempo_backend.folder.dto;

import java.util.UUID;

// null은 기존 값 유지. 루트로 이동할 때만 moveToRoot=true를 지정한다.
public record FolderUpdateRequest(String name, Integer sortOrder, UUID parentFolderId, Boolean moveToRoot) {
}
