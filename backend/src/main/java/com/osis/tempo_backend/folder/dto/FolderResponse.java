package com.osis.tempo_backend.folder.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

// Entity 대신 필요한 ID 및 속성만 반환하여 지연 로딩 객체와 순환 직렬화를 방지한다.
public record FolderResponse(UUID id, UUID chapterId, UUID parentFolderId, String name,
                             int sortOrder, OffsetDateTime createdAt, OffsetDateTime updatedAt) {
}
