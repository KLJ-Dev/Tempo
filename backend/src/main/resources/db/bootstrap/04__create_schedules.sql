-- 사용자별 일정 테이블 생성
CREATE TABLE schedules (

    -- 일정 고유 ID
    schedule_id UUID PRIMARY KEY,

    -- 소유 사용자 ID
    user_id UUID NOT NULL,

    -- 연결 업무 ID (없으면 NULL)
    task_id UUID,

    -- 일정 내용
    content TEXT NOT NULL,

    -- 비고
    note TEXT,

    -- 중요도 (상 / 중 / 하)
    priority VARCHAR(10) NOT NULL DEFAULT '중',

    -- 완료 여부
    completed BOOLEAN NOT NULL DEFAULT FALSE,

    -- 일정 날짜 (양력 기준)
    due_date DATE,

    -- 달력 구분 (양력 / 음력)
    calendar_type VARCHAR(10) NOT NULL DEFAULT '양력',

    -- 음력 원본 날짜
    lunar_date VARCHAR(10),

    -- 윤달 여부
    leap_month BOOLEAN NOT NULL DEFAULT FALSE,

    -- 사용자 테이블 참조
    FOREIGN KEY (user_id)
        REFERENCES users(user_id),

    -- 업무 삭제 시 일정은 유지하고
    -- 연결된 task_id만 NULL로 변경
    FOREIGN KEY (task_id)
        REFERENCES tasks(task_id)
        ON DELETE SET NULL
);