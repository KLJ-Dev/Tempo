package com.osis.tempo_backend.moment.dto;

import java.util.UUID;

// null은 유지, moveToRoot=true이면 Chapter 직속으로 이동.
public record MomentUpdateRequest(String title, Integer sortOrder, UUID folderId, Boolean moveToRoot) {
}
