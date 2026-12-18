CREATE TABLE user_settings(
    user_id UUID,
    language VARCHAR(20) NOT NULL,
    timezone VARCHAR(64) NOT NULL,
    start_page VARCHAR(30) NOT NULL,
    theme VARCHAR(20) NOT NULL,
    font_family VARCHAR(100) NOT NULL,
    default_zoom SMALLINT NOT NULL,
    accent_color VARCHAR(20) NOT NULL,
    auto_save BOOLEAN NOT NULL,
    default_text_format VARCHAR(20) NOT NULL,
    week_start_day SMALLINT NOT NULL,
    notify_share BOOLEAN NOT NULL,
    notify_project BOOLEAN NOT NULL,
    notify_email BOOLEAN NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,

    CONSTRAINT user_settings_PK PRIMARY KEY(user_id),
    CONSTRAINT user_settings_FK FOREIGN KEY(user_id) REFERENCES users(id)
);