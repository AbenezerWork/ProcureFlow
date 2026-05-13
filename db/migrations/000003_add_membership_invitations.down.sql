BEGIN;

DROP INDEX IF EXISTS organization_invitations_email_status_idx;
DROP INDEX IF EXISTS organization_invitations_pending_email_idx;
DROP TABLE IF EXISTS organization_invitations;
DROP TYPE IF EXISTS organization_invitation_status;

COMMIT;
