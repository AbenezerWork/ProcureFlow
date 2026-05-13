BEGIN;

CREATE TYPE organization_invitation_status AS ENUM (
    'pending',
    'accepted',
    'revoked'
);

CREATE TABLE organization_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role membership_role NOT NULL,
    status organization_invitation_status NOT NULL DEFAULT 'pending',
    invited_by_user_id UUID NOT NULL REFERENCES users(id),
    accepted_by_user_id UUID REFERENCES users(id),
    accepted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '14 days',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (btrim(email) <> ''),
    CHECK (
        (status = 'pending' AND accepted_by_user_id IS NULL AND accepted_at IS NULL AND revoked_at IS NULL)
        OR (status = 'accepted' AND accepted_by_user_id IS NOT NULL AND accepted_at IS NOT NULL AND revoked_at IS NULL)
        OR (status = 'revoked' AND accepted_by_user_id IS NULL AND accepted_at IS NULL AND revoked_at IS NOT NULL)
    ),
    FOREIGN KEY (organization_id, invited_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id)
);

CREATE UNIQUE INDEX organization_invitations_pending_email_idx
    ON organization_invitations (organization_id, lower(email))
    WHERE status = 'pending';

CREATE INDEX organization_invitations_email_status_idx
    ON organization_invitations (lower(email), status, expires_at DESC);

COMMIT;
