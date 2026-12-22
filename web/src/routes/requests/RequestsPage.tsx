import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "@/features/auth/auth-context";
import { useOrganization } from "@/features/organizations/organization-context";
import { api } from "@/shared/api/client";
import { Button } from "@/shared/components/ui/Button";
import { DataTable } from "@/shared/components/ui/DataTable";
import { Notice } from "@/shared/components/ui/Notice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useTenantParams } from "@/shared/hooks/useTenantParams";
import { useTenantResource } from "@/shared/hooks/useTenantResource";
import { formatAmount, formatDateTime } from "@/shared/lib/format";
import { canCreateRequest, canWriteOwnRequest } from "@/shared/lib/permissions";
import type { ProcurementRequest } from "@/shared/types/api";

export function RequestsPage() {
  const tenant = useTenantParams();
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const canCreate = canCreateRequest(activeOrganization?.role);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submittingRequestId, setSubmittingRequestId] = useState<string | null>(null);
  const loader = useMemo(
    () => async (token: string, organizationId: string) =>
      (await api.listProcurementRequests(token, organizationId)).procurement_requests,
    [],
  );
  const { data, isLoading, error, reload } = useTenantResource<ProcurementRequest[]>(loader);
  const requests = data ?? [];
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const visibleRequests = requests.filter((request) => {
    const matchesStatus = statusFilter === "all" || request.status === statusFilter;
    const matchesSearch = request.title.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  async function submitDraft(requestId: string) {
    if (!tenant) {
      return;
    }

    setActionError(null);
    setSubmittingRequestId(requestId);

    try {
      await api.submitProcurementRequest(tenant.token, tenant.tenantId, requestId);
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to submit request");
    } finally {
      setSubmittingRequestId(null);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Demand intake"
        title="Procurement requests"
        description="Draft, submit, review, and track internal purchasing demand."
        action={canCreate ? <Link viewTransition className="button button-primary link-button" to="/app/requests/new">New request</Link> : null}
      />

      {error ? <Notice title="Unable to load requests" tone="danger">{error}</Notice> : null}
      {actionError ? <Notice title="Request action failed" tone="danger">{actionError}</Notice> : null}

      <section className="panel">
        <div className="panel-heading">
          <h2>Requests</h2>
          <span>{isLoading ? "Loading" : `${visibleRequests.length} of ${requests.length} total`}</span>
        </div>
        <div className="filter-bar" aria-label="Request filters">
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <label>
            <span>Search</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Request title" />
          </label>
        </div>
        <DataTable
          label="Requests"
          isLoading={isLoading}
          rows={visibleRequests}
          getRowKey={(row) => row.id}
          emptyLabel="No procurement requests are available for this organization."
          columns={[
            { key: "title", header: "Title", render: (row) => <Link viewTransition to={`/app/requests/${row.id}`}>{row.title}</Link> },
            { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
            {
              key: "amount",
              header: "Estimate",
              render: (row) => formatAmount(row.estimated_total_amount, row.currency_code),
            },
            { key: "updated", header: "Updated", render: (row) => formatDateTime(row.updated_at) },
            {
              key: "actions",
              header: "Actions",
              render: (row) => {
                const canSubmit = row.status === "draft" && canWriteOwnRequest(activeOrganization?.role, row.requester_user_id, user?.id);
                return row.status === "draft" ? (
                  <div className="row-actions">
                    <Link viewTransition className="button button-secondary link-button" to={`/app/requests/${row.id}`}>
                      {canSubmit ? "Resume editing" : "View"}
                    </Link>
                    {canSubmit ? <Button
                      busy={submittingRequestId === row.id}
                      onClick={() => void submitDraft(row.id)}
                      type="button"
                    >
                      {submittingRequestId === row.id ? "Submitting" : "Submit"}
                    </Button> : null}
                  </div>
                ) : (
                  <Link viewTransition className="button button-secondary link-button" to={`/app/requests/${row.id}`}>
                    View
                  </Link>
                );
              },
            },
          ]}
        />
      </section>
    </>
  );
}
