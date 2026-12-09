-- 사용자 환경설정 테이블 생성
CREATE TABLE user_settings (

    -- 환경설정 고유 ID (기본키)
    user_id UUID PRIMARY KEY,

    -- 시작 화면
    start_page VARCHAR(30) NOT NULL,

    -- 기본 업무 탭
    default_tab VARCHAR(20) NOT NULL,

    -- 화면 테마 (L:LIGHT / D:DARK)
    theme VARCHAR(20) NOT NULL DEFAULT 'L',

    -- 사용자 테이블 참조 (1:1 관계)
    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
);