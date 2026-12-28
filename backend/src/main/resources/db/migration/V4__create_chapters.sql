CREATE TABLE chapters
(
    id UUID PRIMARY KEY,

    user_id UUID NOT NULL,

    name VARCHAR(100) NOT NULL,

    sort_order INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL,

    updated_at TIMESTAMPTZ NOT NULL,

    -- Chapter 소유 회원의 외래키
    CONSTRAINT chapters_fk
        FOREIGN KEY (user_id)
        REFERENCES users(id)
);

-- 사용자별 Chapter 목록 조회 및 정렬 성능 개선
CREATE INDEX idx_chapters_user_sort
    ON chapters(user_id, sort_order);