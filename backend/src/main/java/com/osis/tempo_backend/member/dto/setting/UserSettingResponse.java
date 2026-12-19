package com.osis.tempo_backend.member.dto.setting;

import java.time.OffsetDateTime;
import java.util.UUID;

public record UserSettingResponse(
        UUID userId,
        String language,
        String timezone,
        String startPage,
        String theme,
        String fontFamily,
        short defaultZoom,
        String accentColor,
        boolean autoSave,
        String defaultTextFormat,
        short weekStartDay,
        boolean notifyShare,
        boolean notifyProject,
        boolean notifyEmail,
        OffsetDateTime updatedAt
) {
}