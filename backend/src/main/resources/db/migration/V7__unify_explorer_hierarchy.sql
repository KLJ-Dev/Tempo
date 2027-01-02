-- 기존 ID, 제목, 시각, 부모 및 기존 Chapter 범위를 보존한다.
ALTER TABLE folders ADD COLUMN user_id UUID;
ALTER TABLE moments ADD COLUMN user_id UUID;
UPDATE folders f SET user_id = c.user_id FROM chapters c WHERE f.chapter_id = c.id;
UPDATE moments m SET user_id = c.user_id FROM chapters c WHERE m.chapter_id = c.id;
ALTER TABLE folders ALTER COLUMN user_id SET NOT NULL, ALTER COLUMN chapter_id DROP NOT NULL;
ALTER TABLE moments ALTER COLUMN user_id SET NOT NULL, ALTER COLUMN chapter_id DROP NOT NULL;
ALTER TABLE chapters ADD CONSTRAINT chapters_user_id_unique UNIQUE (user_id, id);
ALTER TABLE folders ADD CONSTRAINT folders_user_id_unique UNIQUE (user_id, id);
ALTER TABLE folders ADD CONSTRAINT folders_user_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE moments ADD CONSTRAINT moments_user_fk FOREIGN KEY (user_id) REFERENCES users(id);
ALTER TABLE folders ADD CONSTRAINT folders_owned_chapter_fk FOREIGN KEY (user_id, chapter_id) REFERENCES chapters(user_id, id);
ALTER TABLE moments ADD CONSTRAINT moments_owned_chapter_fk FOREIGN KEY (user_id, chapter_id) REFERENCES chapters(user_id, id);
ALTER TABLE folders ADD CONSTRAINT folders_owned_parent_fk FOREIGN KEY (user_id, parent_folder_id) REFERENCES folders(user_id, id);
ALTER TABLE moments ADD CONSTRAINT moments_owned_folder_fk FOREIGN KEY (user_id, folder_id) REFERENCES folders(user_id, id);
-- 하위 트리의 Chapter 범위를 한 트랜잭션에서 함께 변경할 수 있어야 한다.
ALTER TABLE folders DROP CONSTRAINT folders_parent_fk;
ALTER TABLE moments DROP CONSTRAINT moments_folder_fk;
ALTER TABLE folders ADD CONSTRAINT folders_parent_fk FOREIGN KEY (chapter_id, parent_folder_id)
    REFERENCES folders(chapter_id, id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE moments ADD CONSTRAINT moments_folder_fk FOREIGN KEY (chapter_id, folder_id)
    REFERENCES folders(chapter_id, id) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX idx_folders_user_parent_sort ON folders(user_id, parent_folder_id, sort_order);
CREATE INDEX idx_moments_user_folder_sort ON moments(user_id, folder_id, sort_order);
