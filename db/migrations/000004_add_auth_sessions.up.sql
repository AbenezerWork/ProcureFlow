BEGIN;

CREATE TABLE auth_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (btrim(refresh_token_hash) <> '')
);

CREATE UNIQUE INDEX auth_sessions_refresh_token_hash_unique_idx ON auth_sessions (refresh_token_hash);
CREATE INDEX auth_sessions_user_active_idx ON auth_sessions (user_id, expires_at)
    WHERE revoked_at IS NULL;

COMMIT;
