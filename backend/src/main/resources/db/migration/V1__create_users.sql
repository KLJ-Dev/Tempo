-- 사용자 계정 테이블 생성
CREATE TABLE users (
    -- 사용자 고유 ID
    user_id UUID PRIMARY KEY,
    -- 로그인 이메일, 중복 불가
    email VARCHAR(254) NOT NULL UNIQUE,
    -- 암호화된 비밀번호 해시
    password_hash VARCHAR(255) NOT NULL,
    -- 사용자 이름
    name VARCHAR(100) NOT NULL,
    -- 사용자 권한 (USER / ADMIN)
    role VARCHAR(100) NOT NULL DEFAULT 'USER',
    -- 계정 활성화 여부
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    -- 마지막 로그인 시간
    last_login_at TIMESTAMP
);

