CREATE TABLE social_accounts (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    provider VARCHAR(20) NOT NULL,
    provider_user_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT social_accounts_identity_unique UNIQUE (provider, provider_user_id),
    CONSTRAINT social_accounts_provider_check CHECK (provider IN ('google', 'naver', 'kakao'))
);
