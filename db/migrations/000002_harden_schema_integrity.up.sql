BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE UNIQUE INDEX organization_memberships_one_active_owner_idx
    ON organization_memberships (organization_id)
    WHERE role = 'owner' AND status = 'active';

CREATE UNIQUE INDEX rfqs_org_reference_number_lower_idx
    ON rfqs (organization_id, lower(reference_number))
    WHERE reference_number IS NOT NULL;

CREATE UNIQUE INDEX vendors_org_active_name_lower_idx
    ON vendors (organization_id, lower(name))
    WHERE status = 'active';

CREATE UNIQUE INDEX vendors_org_tax_identifier_lower_idx
    ON vendors (organization_id, lower(tax_identifier))
    WHERE tax_identifier IS NOT NULL;

CREATE INDEX vendors_org_name_trgm_idx
    ON vendors USING gin (lower(name) gin_trgm_ops);

CREATE INDEX vendors_org_legal_name_trgm_idx
    ON vendors USING gin (lower(COALESCE(legal_name, '')) gin_trgm_ops);

CREATE INDEX vendors_org_email_trgm_idx
    ON vendors USING gin (lower(COALESCE(email, '')) gin_trgm_ops);

ALTER TABLE procurement_requests
    ADD CONSTRAINT procurement_requests_currency_code_chk
        CHECK (currency_code ~ '^[A-Z]{3}$'),
    ADD CONSTRAINT procurement_requests_status_timestamps_chk
        CHECK (
            (status = 'draft' AND submitted_at IS NULL AND submitted_by_user_id IS NULL AND approved_at IS NULL AND approved_by_user_id IS NULL AND rejected_at IS NULL AND rejected_by_user_id IS NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'submitted' AND submitted_at IS NOT NULL AND submitted_by_user_id IS NOT NULL AND approved_at IS NULL AND approved_by_user_id IS NULL AND rejected_at IS NULL AND rejected_by_user_id IS NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'approved' AND submitted_at IS NOT NULL AND submitted_by_user_id IS NOT NULL AND approved_at IS NOT NULL AND approved_by_user_id IS NOT NULL AND rejected_at IS NULL AND rejected_by_user_id IS NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'rejected' AND submitted_at IS NOT NULL AND submitted_by_user_id IS NOT NULL AND approved_at IS NULL AND approved_by_user_id IS NULL AND rejected_at IS NOT NULL AND rejected_by_user_id IS NOT NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'cancelled' AND approved_at IS NULL AND approved_by_user_id IS NULL AND rejected_at IS NULL AND rejected_by_user_id IS NULL AND cancelled_at IS NOT NULL AND cancelled_by_user_id IS NOT NULL)
        ),
    ADD CONSTRAINT procurement_requests_requester_membership_fk
        FOREIGN KEY (organization_id, requester_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT procurement_requests_submitted_by_membership_fk
        FOREIGN KEY (organization_id, submitted_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT procurement_requests_approved_by_membership_fk
        FOREIGN KEY (organization_id, approved_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT procurement_requests_rejected_by_membership_fk
        FOREIGN KEY (organization_id, rejected_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT procurement_requests_cancelled_by_membership_fk
        FOREIGN KEY (organization_id, cancelled_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id);

ALTER TABLE vendors
    ADD CONSTRAINT vendors_created_by_membership_fk
        FOREIGN KEY (organization_id, created_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT vendors_updated_by_membership_fk
        FOREIGN KEY (organization_id, updated_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id);

ALTER TABLE rfqs
    ADD CONSTRAINT rfqs_status_timestamps_chk
        CHECK (
            (status = 'draft' AND published_at IS NULL AND closed_at IS NULL AND evaluated_at IS NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'published' AND published_at IS NOT NULL AND closed_at IS NULL AND evaluated_at IS NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'closed' AND published_at IS NOT NULL AND closed_at IS NOT NULL AND evaluated_at IS NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'evaluated' AND published_at IS NOT NULL AND closed_at IS NOT NULL AND evaluated_at IS NOT NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'awarded' AND published_at IS NOT NULL AND closed_at IS NOT NULL AND evaluated_at IS NOT NULL AND cancelled_at IS NULL AND cancelled_by_user_id IS NULL)
            OR (status = 'cancelled' AND cancelled_at IS NOT NULL AND cancelled_by_user_id IS NOT NULL)
        ),
    ADD CONSTRAINT rfqs_created_by_membership_fk
        FOREIGN KEY (organization_id, created_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT rfqs_cancelled_by_membership_fk
        FOREIGN KEY (organization_id, cancelled_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id);

ALTER TABLE rfq_vendors
    ADD CONSTRAINT rfq_vendors_attached_by_membership_fk
        FOREIGN KEY (organization_id, attached_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id);

ALTER TABLE quotations
    ADD CONSTRAINT quotations_currency_code_chk
        CHECK (currency_code ~ '^[A-Z]{3}$'),
    ADD CONSTRAINT quotations_status_timestamps_chk
        CHECK (
            (status = 'draft' AND submitted_at IS NULL AND submitted_by_user_id IS NULL AND rejected_at IS NULL AND rejected_by_user_id IS NULL)
            OR (status = 'submitted' AND submitted_at IS NOT NULL AND submitted_by_user_id IS NOT NULL AND rejected_at IS NULL AND rejected_by_user_id IS NULL)
            OR (status = 'rejected' AND rejected_at IS NOT NULL AND rejected_by_user_id IS NOT NULL)
        ),
    ADD CONSTRAINT quotations_submitted_by_membership_fk
        FOREIGN KEY (organization_id, submitted_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT quotations_rejected_by_membership_fk
        FOREIGN KEY (organization_id, rejected_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT quotations_created_by_membership_fk
        FOREIGN KEY (organization_id, created_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id),
    ADD CONSTRAINT quotations_updated_by_membership_fk
        FOREIGN KEY (organization_id, updated_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id);

ALTER TABLE rfq_awards
    ADD CONSTRAINT rfq_awards_awarded_by_membership_fk
        FOREIGN KEY (organization_id, awarded_by_user_id)
        REFERENCES organization_memberships (organization_id, user_id);

CREATE FUNCTION enforce_rfq_publish_readiness()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'published' AND OLD.status IS DISTINCT FROM NEW.status THEN
        IF NOT EXISTS (SELECT 1 FROM rfq_items WHERE organization_id = NEW.organization_id AND rfq_id = NEW.id) THEN
            RAISE EXCEPTION 'published rfq must have at least one item';
        END IF;

        IF NOT EXISTS (SELECT 1 FROM rfq_vendors WHERE organization_id = NEW.organization_id AND rfq_id = NEW.id) THEN
            RAISE EXCEPTION 'published rfq must have at least one vendor';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER rfqs_publish_readiness_trg
    BEFORE UPDATE OF status ON rfqs
    FOR EACH ROW
    EXECUTE FUNCTION enforce_rfq_publish_readiness();

CREATE FUNCTION enforce_rfq_award_validity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    rfq_status_value rfq_status;
    quotation_status_value quotation_status;
BEGIN
    SELECT status INTO rfq_status_value
    FROM rfqs
    WHERE organization_id = NEW.organization_id
      AND id = NEW.rfq_id;

    IF rfq_status_value NOT IN ('evaluated', 'awarded') THEN
        RAISE EXCEPTION 'rfq award requires an evaluated or awarded rfq';
    END IF;

    SELECT status INTO quotation_status_value
    FROM quotations
    WHERE organization_id = NEW.organization_id
      AND rfq_id = NEW.rfq_id
      AND id = NEW.quotation_id;

    IF quotation_status_value IS DISTINCT FROM 'submitted' THEN
        RAISE EXCEPTION 'rfq award requires a submitted quotation';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER rfq_awards_validity_trg
    BEFORE INSERT OR UPDATE ON rfq_awards
    FOR EACH ROW
    EXECUTE FUNCTION enforce_rfq_award_validity();

COMMIT;
