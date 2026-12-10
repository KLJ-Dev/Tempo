package com.osis.tempo_backend.entity;

import java.util.UUID;

public class UserSettingEntity {

    private UUID userId;
    private String startPage;
    private String defaultTab;
    private String theme;

    public UserSettingEntity(
            UUID userId,
            String startPage,
            String defaultTab,
            String theme) {
        this.userId = userId;
        this.startPage = startPage;
        this.defaultTab = defaultTab;
        this.theme = theme;
    }

    public String getTheme() {
        return theme;
    }

    public void setTheme(String theme) {
        this.theme = theme;
    }

    public String getDefaultTab() {
        return defaultTab;
    }

    public void setDefaultTab(String defaultTab) {
        this.defaultTab = defaultTab;
    }

    public String getStartPage() {
        return startPage;
    }

    public void setStartPage(String startPage) {
        this.startPage = startPage;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }
}
