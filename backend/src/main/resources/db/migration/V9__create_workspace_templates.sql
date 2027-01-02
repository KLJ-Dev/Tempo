-- Moment 배치/설정과 실제 Calendar/DataBox 데이터 원본을 분리한다.
-- 기존 회원, Chapter/Folder/Moment 및 기존 SQL/데이터는 수정하지 않는다.
CREATE TABLE moment_layouts (
    moment_id UUID PRIMARY KEY REFERENCES moments(id) ON DELETE CASCADE,
    revision BIGINT NOT NULL DEFAULT 0 CHECK (revision >= 0),
    layout JSONB NOT NULL CHECK (jsonb_typeof(layout) = 'object')
);
CREATE TABLE template_instances (
    moment_id UUID NOT NULL REFERENCES moments(id) ON DELETE CASCADE,
    template_id VARCHAR(100) NOT NULL,
    template_type VARCHAR(20) NOT NULL CHECK (template_type IN ('calendar','databox')),
    sort_order INTEGER NOT NULL CHECK (sort_order >= 0),
    x INTEGER NOT NULL CHECK (x >= 0),
    y INTEGER NOT NULL CHECK (y >= 0),
    width INTEGER NOT NULL CHECK (width > 0),
    height INTEGER NOT NULL CHECK (height > 0),
    settings JSONB NOT NULL CHECK (jsonb_typeof(settings) = 'object'),
    PRIMARY KEY (moment_id, template_id),
    CHECK (x + width <= 24)
);
CREATE TABLE data_sources (
    moment_id UUID NOT NULL,
    template_id VARCHAR(100) NOT NULL,
    PRIMARY KEY (moment_id, template_id),
    FOREIGN KEY (moment_id, template_id) REFERENCES template_instances(moment_id, template_id) ON DELETE CASCADE
);
CREATE TABLE calendar_entries (
    moment_id UUID NOT NULL,
    template_id VARCHAR(100) NOT NULL,
    entry_date DATE NOT NULL,
    entry_id UUID NOT NULL,
    memo TEXT NOT NULL,
    PRIMARY KEY (moment_id, template_id, entry_date),
    FOREIGN KEY (moment_id, template_id) REFERENCES data_sources(moment_id, template_id) ON DELETE CASCADE
);
CREATE TABLE databox_columns (
    moment_id UUID NOT NULL,
    template_id VARCHAR(100) NOT NULL,
    column_order INTEGER NOT NULL CHECK (column_order >= 0),
    name VARCHAR(100) NOT NULL,
    PRIMARY KEY (moment_id, template_id, column_order),
    FOREIGN KEY (moment_id, template_id) REFERENCES data_sources(moment_id, template_id) ON DELETE CASCADE
);
CREATE TABLE databox_rows (
    moment_id UUID NOT NULL,
    template_id VARCHAR(100) NOT NULL,
    row_order INTEGER NOT NULL CHECK (row_order >= 0),
    row_id UUID NOT NULL,
    record_date DATE,
    values_json JSONB NOT NULL CHECK (jsonb_typeof(values_json) = 'array'),
    PRIMARY KEY (moment_id, template_id, row_order),
    UNIQUE (moment_id, template_id, row_id),
    FOREIGN KEY (moment_id, template_id) REFERENCES data_sources(moment_id, template_id) ON DELETE CASCADE
);
CREATE TABLE workspace_preferences (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    preferences JSONB NOT NULL CHECK (jsonb_typeof(preferences) = 'object')
);
