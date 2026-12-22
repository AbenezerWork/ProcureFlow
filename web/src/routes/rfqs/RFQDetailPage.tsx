import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { useOrganization } from "@/features/organizations/organization-context";
import { api } from "@/shared/api/client";
import { ActivityTimeline } from "@/shared/components/activity/ActivityTimeline";
import { Button } from "@/shared/components/ui/Button";
import { DataTable } from "@/shared/components/ui/DataTable";
import { Notice } from "@/shared/components/ui/Notice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { DetailSkeleton } from "@/shared/components/ui/Skeleton";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { WorkflowSteps } from "@/shared/components/ui/WorkflowSteps";
import { useTenantParams } from "@/shared/hooks/useTenantParams";
import { compactRecord, formNumber, formString } from "@/shared/lib/form";
import { formatDateTime } from "@/shared/lib/format";
import { canManageProcurement } from "@/shared/lib/permissions";
import type { Quotation, RFQ, RFQItem, RFQVendor, Vendor } from "@/shared/types/api";

export function RFQDetailPage() {
  const { rfqId = "" } = useParams();
  const tenant = useTenantParams();
  const { activeOrganization } = useOrganization();
  const navigate = useNavigate();
  const [rfq, setRFQ] = useState<RFQ | null>(null);
  const [items, setItems] = useState<RFQItem[]>([]);
  const [rfqVendors, setRFQVendors] = useState<RFQVendor[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!tenant || !rfqId) return;
    setError(null);
    try {
      const [nextRFQ, nextItems, nextRFQVendors, nextVendors, nextQuotations] = await Promise.all([
        api.getRFQ(tenant.token, tenant.tenantId, rfqId),
        api.listRFQItems(tenant.token, tenant.tenantId, rfqId),
        api.listRFQVendors(tenant.token, tenant.tenantId, rfqId),
        api.listVendors(tenant.token, tenant.tenantId),
        api.listQuotations(tenant.token, tenant.tenantId, rfqId),
      ]);
      setRFQ(nextRFQ);
      setItems(nextItems.items);
      setRFQVendors(nextRFQVendors.vendors);
      setVendors(nextVendors.vendors);
      setQuotations(nextQuotations.quotations);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load RFQ");
    }
  }, [rfqId, tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenant || !rfq || !canManageProcurement(activeOrganization?.role)) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    try {
      setRFQ(
        await api.updateRFQ(
          tenant.token,
          tenant.tenantId,
          rfq.id,
          compactRecord({
            reference_number: formString(formData, "reference_number"),
            title: formString(formData, "title"),
            description: formString(formData, "description"),
          }),
        ),
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update RFQ");
    }
  }

  async function transition(action: "publish" | "close" | "evaluate" | "cancel") {
    if (!tenant || !rfq || !canManageProcurement(activeOrganization?.role)) return;
    setError(null);
    try {
      setRFQ(await api.transitionRFQ(tenant.token, tenant.tenantId, rfq.id, action));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} RFQ`);
    }
  }

  async function attachVendor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenant || !rfq || !canManageProcurement(activeOrganization?.role)) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    try {
      await api.attachRFQVendor(tenant.token, tenant.tenantId, rfq.id, formString(formData, "vendor_id") ?? "");
      form.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to attach vendor");
    }
  }

  async function removeVendor(vendorId: string) {
    if (!tenant || !rfq || !canManageProcurement(activeOrganization?.role)) return;
    setError(null);
    try {
      await api.removeRFQVendor(tenant.token, tenant.tenantId, rfq.id, vendorId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove vendor");
    }
  }

  async function createQuotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenant || !rfq || !canManageProcurement(activeOrganization?.role)) return;
    const formData = new FormData(event.currentTarget);
    setError(null);
    try {
      const quotation = await api.createQuotation(
        tenant.token,
        tenant.tenantId,
        rfq.id,
        compactRecord({
          rfq_vendor_id: formString(formData, "rfq_vendor_id") ?? "",
          currency_code: formString(formData, "currency_code"),
          lead_time_days: formNumber(formData, "lead_time_days"),
          payment_terms: formString(formData, "payment_terms"),
          notes: formString(formData, "notes"),
        }) as {
          rfq_vendor_id: string;
          currency_code?: string;
          lead_time_days?: number;
          payment_terms?: string;
          notes?: string;
        },
      );
      navigate(`/app/rfqs/${rfq.id}/quotations/${quotation.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create quotation");
    }
  }

  const activeAttachedVendors = rfqVendors.filter((vendor) => vendor.vendor_status === "active");
  const submittedQuotationCount = quotations.filter((quotation) => quotation.status === "submitted").length;
  const canManage = canManageProcurement(activeOrganization?.role);
  const canEditDraft = canManage && rfq?.status === "draft";
  const canPublish = canManage && rfq?.status === "draft" && activeAttachedVendors.length > 0 && items.length > 0;
  const canClose = canManage && rfq?.status === "published";
  const canEvaluate = canManage && rfq?.status === "closed" && submittedQuotationCount > 0;
  const canAward = canManage && rfq?.status === "evaluated" && submittedQuotationCount > 0;
  const canCancel = canManage && (rfq?.status === "draft" || rfq?.status === "published");

  if (!rfq) {
    return (
      <>
        <PageHeader title="RFQ detail" description="Loading RFQ." />
        {error ? <Notice title="Unable to load RFQ" tone="danger">{error}</Notice> : <DetailSkeleton />}
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Sourcing"
        title={rfq.title}
        description={`${rfq.reference_number ?? "No reference"} · Updated ${formatDateTime(rfq.updated_at)}`}
        action={<StatusBadge status={rfq.status} />}
      />
      <WorkflowSteps label="RFQ progress" status={rfq.status} steps={["draft", "published", "closed", "evaluated", "awarded"]} />
      {error ? <Notice title="RFQ action failed" tone="danger">{error}</Notice> : null}

      <section className="content-grid">
        <form className="panel form-grid span-8" onSubmit={handleUpdate}>
          <div className="panel-heading wide-field">
            <h2>RFQ details</h2>
          </div>
          <label>
            <span>Reference</span>
            <input name="reference_number" defaultValue={rfq.reference_number ?? ""} />
          </label>
          <label>
            <span>Title</span>
            <input name="title" defaultValue={rfq.title} />
          </label>
          <label className="wide-field">
            <span>Description</span>
            <input name="description" defaultValue={rfq.description ?? ""} />
          </label>
          <div className="form-actions wide-field">
            <Button disabled={!canEditDraft} type="submit">Save RFQ</Button>
          </div>
        </form>

        <div className="panel workflow-actions span-4">
          <div className="panel-heading">
            <h2>Next step</h2>
          </div>
          {rfq.status === "draft" ? <p>Attach active vendors, confirm item snapshots, then publish the RFQ.</p> : null}
          {rfq.status === "published" ? <p>Collect vendor quotations, then close the RFQ when responses are complete.</p> : null}
          {rfq.status === "closed" ? <p>Compare submitted quotations and move the RFQ into evaluation.</p> : null}
          {rfq.status === "evaluated" ? <p>Select a submitted quotation and record the award decision.</p> : null}
          {rfq.status === "awarded" ? <p>This RFQ has been awarded. Review the award record and audit trail.</p> : null}
          {rfq.status === "cancelled" ? <p>This RFQ has been cancelled and is no longer actionable.</p> : null}

          {rfq.status === "draft" && canManage ? (
            <Button disabled={!canPublish} variant="secondary" onClick={() => void transition("publish")}>
              {activeAttachedVendors.length === 0 ? "Attach active vendor first" : "Publish RFQ"}
            </Button>
          ) : null}
          {rfq.status === "published" && canManage ? <Button disabled={!canClose} variant="secondary" onClick={() => void transition("close")}>Close RFQ</Button> : null}
          {rfq.status === "closed" && canManage ? <Button disabled={!canEvaluate} variant="secondary" onClick={() => void transition("evaluate")}>Move to evaluation</Button> : null}
          {rfq.status === "closed" || rfq.status === "evaluated" || rfq.status === "awarded" ? (
            <Link viewTransition className="button button-secondary link-button" to={`/app/rfqs/${rfq.id}/comparison`}>Compare quotations</Link>
          ) : null}
          {canAward ? <Link viewTransition className="button button-primary link-button" to={`/app/rfqs/${rfq.id}/award`}>Create award</Link> : null}
          {rfq.status === "awarded" ? <Link viewTransition className="button button-secondary link-button" to={`/app/rfqs/${rfq.id}/award`}>View award</Link> : null}
          {canCancel ? <Button variant="danger" onClick={() => void transition("cancel")}>Cancel RFQ</Button> : null}
        </div>
      </section>

      <section className="content-grid">
        <div className="panel span-8">
          <div className="panel-heading">
            <h2>RFQ items</h2>
            <span>{items.length} lines</span>
          </div>
          <DataTable
            label="RFQ items"
            rows={items}
            getRowKey={(row) => row.id}
            emptyLabel="No RFQ item snapshot is available."
            columns={[
              { key: "line", header: "Line", render: (row) => row.line_number },
              { key: "name", header: "Item", render: (row) => row.item_name },
              { key: "qty", header: "Quantity", render: (row) => `${row.quantity} ${row.unit}` },
              { key: "date", header: "Target", render: (row) => row.target_date ?? "Not set" },
            ]}
          />
        </div>
        {canEditDraft ? <form className="panel form-stack span-4" onSubmit={attachVendor}>
          <div className="panel-heading">
            <h2>Attach vendor</h2>
          </div>
          <label>
            <span>Vendor</span>
            <select name="vendor_id" required>
              <option value="">Select vendor</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit">Attach vendor</Button>
        </form> : null}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Attached vendors</h2>
          <span>{rfqVendors.length} vendors</span>
        </div>
        <DataTable
          label="Attached vendors"
          rows={rfqVendors}
          getRowKey={(row) => row.id}
          emptyLabel="No vendors are attached to this RFQ."
          columns={[
            { key: "vendor", header: "Vendor", render: (row) => row.vendor_name },
            { key: "status", header: "Status", render: (row) => <StatusBadge status={row.vendor_status} /> },
            { key: "attached", header: "Attached", render: (row) => formatDateTime(row.attached_at) },
            { key: "actions", header: "Actions", render: (row) => canEditDraft ? <button type="button" onClick={() => void removeVendor(row.vendor_id)}>Remove</button> : "Locked" },
          ]}
        />
      </section>

      <section className="content-grid">
        <div className="panel span-8">
          <div className="panel-heading">
            <h2>Quotations</h2>
            <span>{quotations.length} quotes</span>
          </div>
          <DataTable
            label="Quotations"
            rows={quotations}
            getRowKey={(row) => row.id}
            emptyLabel="No quotations have been created for this RFQ."
            columns={[
              { key: "vendor", header: "Vendor", render: (row) => row.vendor_name ?? "Not set" },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "currency", header: "Currency", render: (row) => row.currency_code },
              { key: "actions", header: "Actions", render: (row) => <Link viewTransition to={`/app/rfqs/${rfq.id}/quotations/${row.id}`}>Open</Link> },
            ]}
          />
        </div>
        {rfq.status === "published" && canManage ? <form className="panel form-stack span-4" onSubmit={createQuotation}>
          <div className="panel-heading">
            <h2>Create quotation</h2>
          </div>
          <label>
            <span>RFQ vendor</span>
            <select name="rfq_vendor_id" required>
              <option value="">Select vendor</option>
              {rfqVendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.vendor_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Currency</span>
            <input name="currency_code" placeholder="USD" />
          </label>
          <label>
            <span>Lead time days</span>
            <input name="lead_time_days" type="number" min="0" />
          </label>
          <label>
            <span>Payment terms</span>
            <input name="payment_terms" />
          </label>
          <Button type="submit">Create quotation</Button>
        </form> : null}
      </section>

      <ActivityTimeline entityType="rfq" entityId={rfq.id} title="RFQ activity" />
    </>
  );
}
