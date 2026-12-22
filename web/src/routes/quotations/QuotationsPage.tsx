import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "@/features/auth/auth-context";
import { useOrganization } from "@/features/organizations/organization-context";
import { api } from "@/shared/api/client";
import { DataTable } from "@/shared/components/ui/DataTable";
import { Notice } from "@/shared/components/ui/Notice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useTenantResource } from "@/shared/hooks/useTenantResource";
import { formatDateTime } from "@/shared/lib/format";
import { canManageProcurement } from "@/shared/lib/permissions";
import type { Quotation, RFQ } from "@/shared/types/api";

export function QuotationsPage() {
  const { token } = useAuth();
  const { activeOrganization, activeOrganizationId, isLoading: isLoadingOrganization } = useOrganization();
  const canManage = canManageProcurement(activeOrganization?.role);
  const rfqLoader = useMemo(
    () => async (tokenValue: string, organizationId: string) =>
      (await api.listRFQs(tokenValue, organizationId)).rfqs,
    [],
  );
  const { data: rfqs, isLoading: isLoadingRFQs, error: rfqError } = useTenantResource<RFQ[]>(rfqLoader, canManage);
  const [selectedRFQId, setSelectedRFQId] = useState("");
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const visibleQuotations = quotations.filter((quotation) => {
    const matchesStatus = statusFilter === "all" || quotation.status === statusFilter;
    const matchesSearch = (quotation.vendor_name ?? "").toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  useEffect(() => {
    if (!selectedRFQId && rfqs?.[0]) {
      setSelectedRFQId(rfqs[0].id);
    }
  }, [rfqs, selectedRFQId]);

  useEffect(() => {
    async function loadQuotations() {
      if (!canManage || !token || !activeOrganizationId || !selectedRFQId) {
        setQuotations([]);
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const response = await api.listQuotations(token, activeOrganizationId, selectedRFQId);
        setQuotations(response.quotations);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load quotations");
      } finally {
        setIsLoading(false);
      }
    }

    void loadQuotations();
  }, [activeOrganizationId, canManage, selectedRFQId, token]);

  return (
    <>
      <PageHeader
        eyebrow="Vendor responses"
        title="Quotations"
        description="Quotation lists are scoped to a specific RFQ."
      />

      {!canManage && !isLoadingOrganization ? (
        <Notice title="Quotations unavailable" tone="danger">
          Your current organization role cannot manage quotations.
        </Notice>
      ) : null}
      {canManage && rfqError ? <Notice title="Unable to load RFQs" tone="danger">{rfqError}</Notice> : null}
      {error ? <Notice title="Unable to load quotations" tone="danger">{error}</Notice> : null}

      {canManage ? <section className="panel">
        <div className="panel-heading">
          <h2>RFQ quotations</h2>
          <label className="inline-control">
            <span>RFQ</span>
            <select value={selectedRFQId} onChange={(event) => setSelectedRFQId(event.target.value)}>
              {(rfqs ?? []).map((rfq) => (
                <option key={rfq.id} value={rfq.id}>
                  {rfq.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="filter-bar" aria-label="Quotation filters">
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          <label>
            <span>Search</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Vendor name" />
          </label>
          <div className="inline-control">
            <span>Visible</span>
            <strong>{visibleQuotations.length} of {quotations.length}</strong>
          </div>
        </div>
        <DataTable
          label="RFQ quotations"
          isLoading={isLoading || isLoadingRFQs || Boolean(rfqs?.length && !selectedRFQId)}
          rows={visibleQuotations}
          getRowKey={(row) => row.id}
          emptyLabel={selectedRFQId ? "No quotations are available for this RFQ." : "Create an RFQ before reviewing quotations."}
          columns={[
            { key: "vendor", header: "Vendor", render: (row) => row.vendor_name ?? "Not set" },
            { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
            { key: "currency", header: "Currency", render: (row) => row.currency_code },
            { key: "lead", header: "Lead time", render: (row) => row.lead_time_days ?? "Not set" },
            { key: "updated", header: "Updated", render: (row) => formatDateTime(row.updated_at) },
            { key: "actions", header: "Actions", render: (row) => <Link viewTransition to={`/app/rfqs/${row.rfq_id}/quotations/${row.id}`}>Open</Link> },
          ]}
        />
      </section> : null}
    </>
  );
}
