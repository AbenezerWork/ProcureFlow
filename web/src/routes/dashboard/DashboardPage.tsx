import { useMemo } from "react";
import { Link } from "react-router-dom";

import { api } from "@/shared/api/client";
import { Notice } from "@/shared/components/ui/Notice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { StageBars } from "@/shared/components/ui/StageBars";
import { DataTable } from "@/shared/components/ui/DataTable";
import { formatAmount, formatDateTime } from "@/shared/lib/format";
import { useTenantResource } from "@/shared/hooks/useTenantResource";
import type { Health, ProcurementRequest, RFQ, Vendor } from "@/shared/types/api";

type DashboardData = {
  requests: ProcurementRequest[];
  approvals: ProcurementRequest[];
  rfqs: RFQ[];
  vendors: Vendor[];
  health: Health;
};

const requestStages: ProcurementRequest["status"][] = ["draft", "submitted", "approved", "rejected", "cancelled"];
const rfqStages: RFQ["status"][] = ["draft", "published", "closed", "evaluated", "awarded", "cancelled"];

function countByStage<Status extends string>(stages: Status[], records: Array<{ status: Status }>) {
  return stages.map((stage) => ({
    label: stage,
    count: records.filter((record) => record.status === stage).length,
  }));
}

export function DashboardPage() {
  const loader = useMemo(
    () => async (token: string, organizationId: string): Promise<DashboardData> => {
      const [requests, approvals, rfqs, vendors, health] = await Promise.all([
        api.listProcurementRequests(token, organizationId),
        api.listApprovalInbox(token, organizationId),
        api.listRFQs(token, organizationId),
        api.listVendors(token, organizationId),
        api.health(organizationId),
      ]);

      return {
        requests: requests.procurement_requests,
        approvals: approvals.procurement_requests,
        rfqs: rfqs.rfqs,
        vendors: vendors.vendors,
        health,
      };
    },
    [],
  );

  const { data, isLoading, error } = useTenantResource(loader);
  const requests = data?.requests ?? [];
  const rfqs = data?.rfqs ?? [];
  const vendors = data?.vendors ?? [];
  const approvals = data?.approvals ?? [];
  // Until data arrives the counts are unknown, which is not the same as zero.
  const metric = (count: number) => (data ? count : null);
  const isFirstLoad = isLoading && !data;

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Dashboard"
        description="Track demand intake, approval pressure, sourcing progress, and active supplier coverage."
      />

      {error ? <Notice title="Dashboard data unavailable" tone="danger">{error}</Notice> : null}

      <section className="metric-grid" aria-label="Operational summary">
        <Metric label="Draft requests" isLoading={isFirstLoad} value={metric(requests.filter((item) => item.status === "draft").length)} />
        <Metric label="Pending approvals" isLoading={isFirstLoad} value={metric(approvals.length)} tone="attention" />
        <Metric label="Published RFQs" isLoading={isFirstLoad} value={metric(rfqs.filter((item) => item.status === "published").length)} />
        <Metric label="Awarded RFQs" isLoading={isFirstLoad} value={metric(rfqs.filter((item) => item.status === "awarded").length)} />
        <Metric label="Active vendors" isLoading={isFirstLoad} value={metric(vendors.filter((item) => item.status === "active").length)} />
      </section>

      <section className="content-grid">
        <div className="panel span-8">
          <div className="panel-heading">
            <h2>Requests needing approval</h2>
            <span>{isLoading ? "Loading" : `${approvals.length} open`}</span>
          </div>
          <DataTable
            label="Requests needing approval"
            isLoading={isLoading}
            rows={approvals.slice(0, 6)}
            getRowKey={(row) => row.id}
            emptyLabel="No submitted requests are awaiting approval."
            columns={[
              { key: "title", header: "Request", render: (row) => <Link viewTransition to={`/app/requests/${row.id}`}>{row.title}</Link> },
              {
                key: "amount",
                header: "Estimate",
                render: (row) => formatAmount(row.estimated_total_amount, row.currency_code),
              },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "updated", header: "Updated", render: (row) => formatDateTime(row.updated_at) },
            ]}
          />
        </div>

        <div className="panel span-4">
          <div className="panel-heading">
            <h2>Recent RFQs</h2>
            <span>{isFirstLoad ? "Loading" : `${rfqs.length} total`}</span>
          </div>
          {isFirstLoad ? (
            <div aria-hidden="true" className="skeleton-stack">
              <span className="skeleton skeleton-field" />
              <span className="skeleton skeleton-field" />
              <span className="skeleton skeleton-field" />
            </div>
          ) : null}
          <div className="stack-list">
            {rfqs.slice(0, 5).map((rfq) => (
              <article key={rfq.id} className="stack-list-item">
                <div>
                  <Link viewTransition to={`/app/rfqs/${rfq.id}`}><strong>{rfq.title}</strong></Link>
                  <span>{rfq.reference_number ?? "No reference"}</span>
                </div>
                <StatusBadge status={rfq.status} />
              </article>
            ))}
            {data && rfqs.length === 0 ? <p className="empty-copy">No RFQs have been created yet.</p> : null}
          </div>
        </div>
      </section>

      {data ? (
        <section className="content-grid">
          <div className="panel span-6">
            <div className="panel-heading">
              <h2>Requests by status</h2>
              <span>{requests.length} total</span>
            </div>
            <StageBars stages={countByStage(requestStages, requests)} />
          </div>
          <div className="panel span-6">
            <div className="panel-heading">
              <h2>RFQs by stage</h2>
              <span>{rfqs.length} total</span>
            </div>
            <StageBars stages={countByStage(rfqStages, rfqs)} />
          </div>
        </section>
      ) : null}

      {data?.health ? (
        <p className="system-status">
          <strong>API {data.health.status}</strong> {data.health.name} · {data.health.environment} · {data.health.version}
        </p>
      ) : null}
    </>
  );
}

type MetricProps = {
  label: string;
  value: number | null;
  isLoading: boolean;
  tone?: "default" | "attention";
};

function Metric({ label, value, isLoading, tone = "default" }: MetricProps) {
  const isPressing = tone === "attention" && Boolean(value);

  return (
    <article className={`metric-card ${isPressing ? "metric-attention" : ""}`}>
      <span>{label}</span>
      {isLoading ? <strong aria-hidden="true" className="skeleton" /> : <strong className="metric-value">{value ?? "–"}</strong>}
    </article>
  );
}
