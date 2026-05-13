BEGIN;

DROP TRIGGER IF EXISTS rfq_awards_validity_trg ON rfq_awards;
DROP FUNCTION IF EXISTS enforce_rfq_award_validity();

DROP TRIGGER IF EXISTS rfqs_publish_readiness_trg ON rfqs;
DROP FUNCTION IF EXISTS enforce_rfq_publish_readiness();

ALTER TABLE rfq_awards
    DROP CONSTRAINT IF EXISTS rfq_awards_awarded_by_membership_fk;

ALTER TABLE quotations
    DROP CONSTRAINT IF EXISTS quotations_updated_by_membership_fk,
    DROP CONSTRAINT IF EXISTS quotations_created_by_membership_fk,
    DROP CONSTRAINT IF EXISTS quotations_rejected_by_membership_fk,
    DROP CONSTRAINT IF EXISTS quotations_submitted_by_membership_fk,
    DROP CONSTRAINT IF EXISTS quotations_status_timestamps_chk,
    DROP CONSTRAINT IF EXISTS quotations_currency_code_chk;

ALTER TABLE rfq_vendors
    DROP CONSTRAINT IF EXISTS rfq_vendors_attached_by_membership_fk;

ALTER TABLE rfqs
    DROP CONSTRAINT IF EXISTS rfqs_cancelled_by_membership_fk,
    DROP CONSTRAINT IF EXISTS rfqs_created_by_membership_fk,
    DROP CONSTRAINT IF EXISTS rfqs_status_timestamps_chk;

ALTER TABLE vendors
    DROP CONSTRAINT IF EXISTS vendors_updated_by_membership_fk,
    DROP CONSTRAINT IF EXISTS vendors_created_by_membership_fk;

ALTER TABLE procurement_requests
    DROP CONSTRAINT IF EXISTS procurement_requests_cancelled_by_membership_fk,
    DROP CONSTRAINT IF EXISTS procurement_requests_rejected_by_membership_fk,
    DROP CONSTRAINT IF EXISTS procurement_requests_approved_by_membership_fk,
    DROP CONSTRAINT IF EXISTS procurement_requests_submitted_by_membership_fk,
    DROP CONSTRAINT IF EXISTS procurement_requests_requester_membership_fk,
    DROP CONSTRAINT IF EXISTS procurement_requests_status_timestamps_chk,
    DROP CONSTRAINT IF EXISTS procurement_requests_currency_code_chk;

DROP INDEX IF EXISTS vendors_org_email_trgm_idx;
DROP INDEX IF EXISTS vendors_org_legal_name_trgm_idx;
DROP INDEX IF EXISTS vendors_org_name_trgm_idx;
DROP INDEX IF EXISTS vendors_org_tax_identifier_lower_idx;
DROP INDEX IF EXISTS vendors_org_active_name_lower_idx;
DROP INDEX IF EXISTS rfqs_org_reference_number_lower_idx;
DROP INDEX IF EXISTS organization_memberships_one_active_owner_idx;

COMMIT;
