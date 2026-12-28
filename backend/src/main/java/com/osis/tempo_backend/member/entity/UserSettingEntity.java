package com.osis.tempo_backend.member.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "user_settings")
public class UserSettingEntity {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @MapsId //연결된 User의 PK를 자신의 PK로 사용
    @OneToOne(fetch = FetchType.LAZY, optional = false)//User와 1:1 관계
    @JoinColumn(name = "user_id")//user_id 컬럼을 통해 연결
    private UserEntity user;


    @Column(name = "language", nullable = false, length = 20)
    private String language = "ko-KR";

    @Column(name = "timezone", nullable = false, length = 64)
    private String timezone = "Asia/Seoul";

    @Column(name = "start_page", nullable = false, length = 30)
    private String startPage = "HOME";

    @Column(name = "theme", nullable = false, length = 20)
    private String theme = "SYSTEM";

    @Column(name = "font_family", nullable = false, length = 100)
    private String fontFamily = "DEFAULT";

    @Column(name = "default_zoom", nullable = false)
    private short defaultZoom = 100;

    @Column(name = "accent_color", nullable = false, length = 20)
    private String accentColor = "DEFAULT";

    @Column(name = "auto_save", nullable = false)
    private boolean autoSave = true;

    @Column(name = "default_text_format", nullable = false, length = 20)
    private String defaultTextFormat = "MARKDOWN";

    @Column(name = "week_start_day", nullable = false)
    private short weekStartDay = 1;

    @Column(name = "notify_share", nullable = false)
    private boolean notifyShare = true;

    @Column(name = "notify_project", nullable = false)
    private boolean notifyProject = true;

    @Column(name = "notify_email", nullable = false)
    private boolean notifyEmail = false;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    // JPA 기본 생성자
    protected UserSettingEntity() {
    }

    // 회원 환경설정 생성
    public UserSettingEntity(UserEntity user) {
        this.user = user;
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getUserId() {
        return this.userId;
    }

    public String getTheme() {
        return this.theme;
    }

    public String getLanguage() {
        return this.language;
    }
    public String getTimezone() {
        return this.timezone;
    }

    public String getStartPage() {
        return this.startPage;
    }

    public String getFontFamily() {
        return this.fontFamily;
    }

    public short getDefaultZoom() {
        return this.defaultZoom;
    }

    public String getAccentColor() {
        return this.accentColor;
    }

    public boolean isAutoSave() {
        return this.autoSave;
    }

    public String getDefaultTextFormat() {
        return this.defaultTextFormat;
    }

    public short getWeekStartDay() {
        return this.weekStartDay;
    }

    public boolean isNotifyShare() {
        return this.notifyShare;
    }

    public boolean isNotifyProject() {
        return this.notifyProject;
    }

    public boolean isNotifyEmail() {
        return this.notifyEmail;
    }

    public OffsetDateTime getUpdatedAt() {
        return this.updatedAt;
    }

    // null인 항목은 기존 설정을 유지한다.
    public void updateSettings(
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
        if (language != null) {
            this.language = language;
        }

        if (timezone != null) {
            this.timezone = timezone;
        }

        if (startPage != null) {
            this.startPage = startPage;
        }

        if (theme != null) {
            this.theme = theme;
        }

        if (fontFamily != null) {
            this.fontFamily = fontFamily;
        }

        if (defaultZoom != null) {
            this.defaultZoom = defaultZoom;
        }

        if (accentColor != null) {
            this.accentColor = accentColor;
        }

        if (autoSave != null) {
            this.autoSave = autoSave;
        }

        if (defaultTextFormat != null) {
            this.defaultTextFormat = defaultTextFormat;
        }

        if (weekStartDay != null) {
            this.weekStartDay = weekStartDay;
        }

        if (notifyShare != null) {
            this.notifyShare = notifyShare;
        }

        if (notifyProject != null) {
            this.notifyProject = notifyProject;
        }

        if (notifyEmail != null) {
            this.notifyEmail = notifyEmail;
        }

        this.updatedAt = OffsetDateTime.now();
    }
}
