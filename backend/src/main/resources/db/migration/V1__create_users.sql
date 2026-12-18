CREATE TABLE users (
    id UUID,
    email VARCHAR(254),
    display_name VARCHAR(100) NOT NULL,
    profile_image_url TEXT,
    status SMALLINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    last_login_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,

    CONSTRAINT users_PK PRIMARY KEY (id)
);