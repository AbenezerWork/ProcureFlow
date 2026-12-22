import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useOrganization } from "@/features/organizations/organization-context";
import { api } from "@/shared/api/client";
import { DataTable } from "@/shared/components/ui/DataTable";
import { Notice } from "@/shared/components/ui/Notice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useTenantResource } from "@/shared/hooks/useTenantResource";
import { formatDateTime } from "@/shared/lib/format";
import { canManageProcurement } from "@/shared/lib/permissions";
import type { RFQ } from "@/shared/types/api";

export function RFQsPage() {
  const { activeOrganization } = useOrganization();
  const canManage = canManageProcurement(activeOrganization?.role);
  const loader = useMemo(
    () => async (token: string, organizationId: string) =>
      (await api.listRFQs(token, organizationId)).rfqs,
    [],
  );
  const { data, isLoading, error } = useTenantResource<RFQ[]>(loader);
  const rfqs = data ?? [];
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const visibleRFQs = rfqs.filter((rfq) => {
    const haystack = [rfq.title, rfq.reference_number].filter(Boolean).join(" ").toLowerCase();
    const matchesStatus = statusFilter === "all" || rfq.status === statusFilter;
    return matchesStatus && haystack.includes(search.toLowerCase());
  });

  return (
    <>
      <PageHeader
        eyebrow="Sourcing"
        title="RFQs"
        description="Create RFQs from approved requests, attach vendors, publish, compare, and award."
        action={canManage ? <Link viewTransition className="button button-primary link-button" to="/app/rfqs/new">New RFQ</Link> : null}
      />

      {error ? <Notice title="Unable to load RFQs" tone="danger">{error}</Notice> : null}

      <section className="panel">
        <div className="panel-heading">
          <h2>RFQ pipeline</h2>
          <span>{isLoading ? "Loading" : `${visibleRFQs.length} of ${rfqs.length} events`}</span>
        </div>
        <div className="filter-bar" aria-label="RFQ filters">
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="closed">Closed</option>
              <option value="evaluated">Evaluated</option>
              <option value="awarded">Awarded</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <label>
            <span>Search</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title or reference" />
          </label>
        </div>
        <DataTable
          label="RFQ pipeline"
          isLoading={isLoading}
          rows={visibleRFQs}
          getRowKey={(row) => row.id}
          emptyLabel="No RFQs have been created for this organization."
          columns={[
            { key: "title", header: "Title", render: (row) => <Link viewTransition to={`/app/rfqs/${row.id}`}>{row.title}</Link> },
            { key: "reference", header: "Reference", render: (row) => row.reference_number ?? "Not set" },
            { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
            { key: "updated", header: "Updated", render: (row) => formatDateTime(row.updated_at) },
          ]}
        />
      </section>
    </>
  );
}
