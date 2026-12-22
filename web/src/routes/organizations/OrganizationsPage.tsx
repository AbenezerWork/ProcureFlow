import { FormEvent, useCallback, useEffect, useState } from "react";

import { useAuth } from "@/features/auth/auth-context";
import { useOrganization } from "@/features/organizations/organization-context";
import { api } from "@/shared/api/client";
import { Button } from "@/shared/components/ui/Button";
import { DataTable } from "@/shared/components/ui/DataTable";
import { Notice } from "@/shared/components/ui/Notice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatDateTime } from "@/shared/lib/format";
import type { ID, OrganizationInvitation } from "@/shared/types/api";

export function OrganizationsPage() {
  const { token } = useAuth();
  const {
    organizations,
    activeOrganizationId,
    selectOrganization,
    createOrganization,
    refreshOrganizations,
    error,
    isLoading,
  } = useOrganization();
  const [formError, setFormError] = useState<string | null>(null);
  const [invitationError, setInvitationError] = useState<string | null>(null);
  const [invitations, setInvitations] = useState<OrganizationInvitation[]>([]);
  const [isLoadingInvitations, setIsLoadingInvitations] = useState(false);
  const [acceptingInvitationId, setAcceptingInvitationId] = useState<ID | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadInvitations = useCallback(async () => {
    if (!token) {
      setInvitations([]);
      return;
    }

    setIsLoadingInvitations(true);
    setInvitationError(null);
    try {
      const response = await api.listInvitations(token);
      setInvitations(response.invitations);
    } catch (err) {
      setInvitationError(err instanceof Error ? err.message : "Unable to load invitations");
    } finally {
      setIsLoadingInvitations(false);
    }
  }, [token]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      await createOrganization({
        name: String(formData.get("name") ?? ""),
        slug: String(formData.get("slug") ?? "") || undefined,
      });
      form.reset();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to create organization");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleAcceptInvitation(invitationId: ID) {
    if (!token) return;

    setInvitationError(null);
    setAcceptingInvitationId(invitationId);
    try {
      await api.acceptInvitation(token, invitationId);
      await refreshOrganizations();
      await loadInvitations();
    } catch (err) {
      setInvitationError(err instanceof Error ? err.message : "Unable to accept invitation");
    } finally {
      setAcceptingInvitationId(null);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Tenant setup"
        title="Organizations"
        description="Create workspaces and switch the tenant context used by organization-scoped API calls."
      />

      {error ? <Notice title="Unable to load organizations" tone="danger">{error}</Notice> : null}
      {formError ? <Notice title="Unable to create organization" tone="danger">{formError}</Notice> : null}
      {invitationError ? <Notice title="Invitation action failed" tone="danger">{invitationError}</Notice> : null}

      <section className="content-grid">
        <div className="panel span-12">
          <div className="panel-heading">
            <h2>Pending invitations</h2>
            <span>{isLoadingInvitations ? "Loading" : `${invitations.length} pending`}</span>
          </div>
          <DataTable
            label="Pending invitations"
            isLoading={isLoadingInvitations}
            rows={invitations}
            getRowKey={(row) => row.id}
            emptyLabel="No pending organization invitations."
            columns={[
              { key: "organization", header: "Organization", render: (row) => row.organization_name },
              { key: "role", header: "Role", render: (row) => <StatusBadge status={row.role} /> },
              { key: "expires", header: "Expires", render: (row) => formatDateTime(row.expires_at) },
              {
                key: "accept",
                header: "Action",
                render: (row) => (
                  <button
                    type="button"
                    disabled={acceptingInvitationId === row.id}
                    onClick={() => void handleAcceptInvitation(row.id)}
                  >
                    {acceptingInvitationId === row.id ? "Accepting" : "Accept"}
                  </button>
                ),
              },
            ]}
          />
        </div>

        <div className="panel span-8">
          <div className="panel-heading">
            <h2>My organizations</h2>
            <span>{isLoading ? "Loading" : `${organizations.length} available`}</span>
          </div>
          <DataTable
            label="My organizations"
            isLoading={isLoading}
            rows={organizations}
            getRowKey={(row) => row.organization.id}
            emptyLabel="Create an organization to begin using ProcureFlow."
            columns={[
              { key: "name", header: "Name", render: (row) => row.organization.name },
              { key: "role", header: "Role", render: (row) => <StatusBadge status={row.role} /> },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              {
                key: "created",
                header: "Created",
                render: (row) => formatDateTime(row.organization.created_at),
              },
              {
                key: "active",
                header: "Tenant",
                render: (row) =>
                  row.organization.id === activeOrganizationId ? (
                    <strong>Selected</strong>
                  ) : (
                    <button type="button" onClick={() => selectOrganization(row.organization.id)}>
                      Select
                    </button>
                  ),
              },
            ]}
          />
        </div>

        <form className="panel form-stack span-4" onSubmit={handleSubmit}>
          <div className="panel-heading">
            <h2>Create organization</h2>
          </div>
          <label>
            <span>Name</span>
            <input name="name" required />
          </label>
          <label>
            <span>Slug</span>
            <input name="slug" placeholder="global-ops" />
          </label>
          <Button busy={isSubmitting} type="submit">
            {isSubmitting ? "Creating" : "Create organization"}
          </Button>
        </form>
      </section>
    </>
  );
}
