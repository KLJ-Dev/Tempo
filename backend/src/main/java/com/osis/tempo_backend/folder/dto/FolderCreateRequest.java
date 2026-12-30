package com.osis.tempo_backend.folder.dto;

import java.util.UUID;

// Chapter ID는 URL에서 받는다. parentFolderId가 null이면 최상위 Folder이다.
public record FolderCreateRequest(String name, UUID parentFolderId) {
}
