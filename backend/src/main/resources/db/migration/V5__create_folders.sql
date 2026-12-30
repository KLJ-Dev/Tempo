CREATE TABLE folders
(
    id UUID PRIMARY KEY,
    chapter_id UUID NOT NULL,
    parent_folder_id UUID,
    name VARCHAR(100) NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,

    -- Chapter 삭제 시 하위 Folder를 자동 삭제하지 않는다.
    CONSTRAINT folders_chapter_fk FOREIGN KEY (chapter_id)
        REFERENCES chapters(id) ON DELETE RESTRICT,
    -- 같은 Chapter 안의 부모만 참조할 수 있도록 복합 외래키를 사용한다.
    CONSTRAINT folders_chapter_id_unique UNIQUE (chapter_id, id),
    CONSTRAINT folders_parent_fk FOREIGN KEY (chapter_id, parent_folder_id)
        REFERENCES folders(chapter_id, id) ON DELETE RESTRICT,
    CONSTRAINT folders_not_self CHECK (parent_folder_id IS DISTINCT FROM id),
    CONSTRAINT folders_sort_order_check CHECK (sort_order >= 0)
);

CREATE INDEX idx_folders_chapter_parent_sort
    ON folders(chapter_id, parent_folder_id, sort_order);
