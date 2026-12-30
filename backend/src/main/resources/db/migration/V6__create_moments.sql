CREATE TABLE moments
(
    id UUID PRIMARY KEY,
    chapter_id UUID NOT NULL,
    folder_id UUID,
    title VARCHAR(100) NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,

    CONSTRAINT moments_chapter_fk FOREIGN KEY (chapter_id)
        REFERENCES chapters(id) ON DELETE RESTRICT,
    -- 선택적 Folder는 동일 Chapter에 속해야 하며 하위 Moment가 있으면 삭제를 제한한다.
    CONSTRAINT moments_folder_fk FOREIGN KEY (chapter_id, folder_id)
        REFERENCES folders(chapter_id, id) ON DELETE RESTRICT,
    CONSTRAINT moments_sort_order_check CHECK (sort_order >= 0)
);
CREATE INDEX idx_moments_chapter_folder_sort ON moments(chapter_id, folder_id, sort_order);
