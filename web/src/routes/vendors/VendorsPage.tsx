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
import type { Vendor } from "@/shared/types/api";

export function VendorsPage() {
  const { activeOrganization } = useOrganization();
  const canManage = canManageProcurement(activeOrganization?.role);
  const loader = useMemo(
    () => async (token: string, organizationId: string) =>
      (await api.listVendors(token, organizationId)).vendors,
    [],
  );
  const { data, isLoading, error } = useTenantResource<Vendor[]>(loader);
  const vendors = data ?? [];
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const visibleVendors = vendors.filter((vendor) => {
    const haystack = [vendor.name, vendor.legal_name, vendor.contact_name, vendor.email].filter(Boolean).join(" ").toLowerCase();
    const matchesStatus = statusFilter === "all" || vendor.status === statusFilter;
    return matchesStatus && haystack.includes(search.toLowerCase());
  });

  return (
    <>
      <PageHeader
        eyebrow="Supplier base"
        title="Vendors"
        description="Manage vendor records that can be attached to sourcing events."
        action={canManage ? <Link viewTransition className="button button-primary link-button" to="/app/vendors/new">New vendor</Link> : null}
      />

      {error ? <Notice title="Unable to load vendors" tone="danger">{error}</Notice> : null}

      <section className="panel">
        <div className="panel-heading">
          <h2>Vendor directory</h2>
          <span>{isLoading ? "Loading" : `${visibleVendors.length} of ${vendors.length} vendors`}</span>
        </div>
        <div className="filter-bar" aria-label="Vendor filters">
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <label>
            <span>Search</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, contact, or email" />
          </label>
        </div>
        <DataTable
          label="Vendor directory"
          isLoading={isLoading}
          rows={visibleVendors}
          getRowKey={(row) => row.id}
          emptyLabel="No vendors have been added for this organization."
          columns={[
            { key: "name", header: "Vendor", render: (row) => <Link viewTransition to={`/app/vendors/${row.id}`}>{row.name}</Link> },
            { key: "contact", header: "Contact", render: (row) => row.contact_name ?? "Not set" },
            { key: "email", header: "Email", render: (row) => row.email ?? "Not set" },
            { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
            { key: "updated", header: "Updated", render: (row) => formatDateTime(row.updated_at) },
          ]}
        />
      </section>
    </>
  );
}
