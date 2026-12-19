package com.osis.tempo_backend.member.dto.setting;

public record UserSettingUpdateRequest (
        String language,
        String timezone,
        String startPage,
        String theme,
        String fontFamily,
        Short defaultZoom,
        String accentColor,
        Boolean autoSave,
        String defaultTextFormat,
        Short weekStartDay,
        Boolean notifyShare,
        Boolean notifyProject,
        Boolean notifyEmail
) {
}
