-- 사용자별 업무 테이블 생성
CREATE TABLE tasks (

    -- 업무 고유 ID
    task_id UUID PRIMARY KEY,

    -- 소유 사용자 ID
    user_id UUID NOT NULL,

    -- 상위 업무 ID (없으면 NULL)
    parent_id UUID,

    -- 업무 내용
    content TEXT NOT NULL,

    -- 비고
    note TEXT,

    -- 중요도 (상 / 중 / 하)
    priority VARCHAR(10) NOT NULL DEFAULT '하',

    -- 완료 여부
    completed BOOLEAN NOT NULL DEFAULT FALSE,

    -- 완료 기한
    due_date DATE NOT NULL,

    -- 사용자 테이블 참조
    FOREIGN KEY (user_id)
        REFERENCES users(user_id),

    -- 자기 참조 (상위 업무 연결)
    FOREIGN KEY (parent_id)
        REFERENCES tasks(task_id)
);