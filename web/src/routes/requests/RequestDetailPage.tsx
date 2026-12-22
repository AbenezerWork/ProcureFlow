import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useAuth } from "@/features/auth/auth-context";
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
import { compactRecord, formString } from "@/shared/lib/form";
import { formatAmount, formatDateTime } from "@/shared/lib/format";
import { canAccessApprovals, canManageProcurement, canWriteOwnRequest, canWriteRequest } from "@/shared/lib/permissions";
import type { ProcurementItem, ProcurementRequest } from "@/shared/types/api";

export function RequestDetailPage() {
  const { requestId = "" } = useParams();
  const tenant = useTenantParams();
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const [request, setRequest] = useState<ProcurementRequest | null>(null);
  const [items, setItems] = useState<ProcurementItem[]>([]);
  const [decisionComment, setDecisionComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const load = useCallback(async () => {
    if (!tenant || !requestId) return;
    setIsLoading(true);
    setError(null);
    try {
      const [nextRequest, nextItems] = await Promise.all([
        api.getProcurementRequest(tenant.token, tenant.tenantId, requestId),
        api.listProcurementRequestItems(tenant.token, tenant.tenantId, requestId),
      ]);
      setRequest(nextRequest);
      setItems(nextItems.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load request");
    } finally {
      setIsLoading(false);
    }
  }, [requestId, tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function mutate(action: () => Promise<ProcurementRequest>) {
    setError(null);
    try {
      setRequest(await action());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    }
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenant || !request || !canWriteRequest(activeOrganization?.role, request.requester_user_id, user?.id)) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    await mutate(() =>
      api.updateProcurementRequest(
        tenant.token,
        tenant.tenantId,
        request.id,
        compactRecord({
          title: formString(formData, "title"),
          description: formString(formData, "description"),
          justification: formString(formData, "justification"),
          currency_code: formString(formData, "currency_code"),
          estimated_total_amount: formString(formData, "estimated_total_amount"),
        }),
      ),
    );
  }

  async function handleCreateItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenant || !request || !canWriteRequest(activeOrganization?.role, request.requester_user_id, user?.id)) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    try {
      await api.createProcurementRequestItem(tenant.token, tenant.tenantId, request.id, {
        item_name: formString(formData, "item_name") ?? "",
        quantity: formString(formData, "quantity") ?? "",
        unit: formString(formData, "unit") ?? "",
        description: formString(formData, "description"),
        estimated_unit_price: formString(formData, "estimated_unit_price"),
        needed_by_date: formString(formData, "needed_by_date"),
      });
      form.reset();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add item");
    }
  }

  async function deleteItem(itemId: string) {
    if (!tenant || !request || !canWriteRequest(activeOrganization?.role, request.requester_user_id, user?.id)) return;
    setError(null);
    try {
      await api.deleteProcurementRequestItem(tenant.token, tenant.tenantId, request.id, itemId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete item");
    }
  }

  async function updateItem(event: FormEvent<HTMLFormElement>, itemId: string) {
    event.preventDefault();
    if (!tenant || !request || !canWriteRequest(activeOrganization?.role, request.requester_user_id, user?.id)) return;
    const formData = new FormData(event.currentTarget);
    setError(null);
    try {
      await api.updateProcurementRequestItem(
        tenant.token,
        tenant.tenantId,
        request.id,
        itemId,
        compactRecord({
          item_name: formString(formData, "item_name"),
          quantity: formString(formData, "quantity"),
          unit: formString(formData, "unit"),
          estimated_unit_price: formString(formData, "estimated_unit_price"),
          needed_by_date: formString(formData, "needed_by_date"),
        }),
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update item");
    }
  }

  const activeRole = activeOrganization?.role;
  const canWriteThisRequest = canWriteRequest(activeRole, request?.requester_user_id, user?.id);
  const canEditDraft = request?.status === "draft" && canWriteThisRequest;
  const canSubmit = request?.status === "draft" && items.length > 0 && canWriteOwnRequest(activeRole, request?.requester_user_id, user?.id);
  const canDecide = request?.status === "submitted" && canAccessApprovals(activeRole);
  const canCancel = (request?.status === "draft" || request?.status === "submitted") && canWriteThisRequest;

  if (!request) {
    return (
      <>
        <PageHeader title="Request detail" description={isLoading ? "Loading request." : "No request loaded."} />
        {error ? <Notice title="Unable to load request" tone="danger">{error}</Notice> : null}
        {isLoading ? <DetailSkeleton /> : null}
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Demand intake"
        title={request.title}
        description={`${formatAmount(request.estimated_total_amount, request.currency_code)} · Updated ${formatDateTime(request.updated_at)}`}
        action={<StatusBadge status={request.status} />}
      />

      <WorkflowSteps label="Request progress" status={request.status} steps={["draft", "submitted", "approved"]} />

      {error ? <Notice title="Request action failed" tone="danger">{error}</Notice> : null}

      <section className="content-grid">
        <form className="panel form-grid span-8" onSubmit={handleUpdate}>
          <div className="panel-heading wide-field">
            <h2>Request details</h2>
          </div>
          <label>
            <span>Title</span>
            <input name="title" defaultValue={request.title} />
          </label>
          <label>
            <span>Currency</span>
            <input name="currency_code" defaultValue={request.currency_code} />
          </label>
          <label>
            <span>Estimated total</span>
            <input name="estimated_total_amount" defaultValue={request.estimated_total_amount ?? ""} />
          </label>
          <label className="wide-field">
            <span>Description</span>
            <input name="description" defaultValue={request.description ?? ""} />
          </label>
          <label className="wide-field">
            <span>Justification</span>
            <input name="justification" defaultValue={request.justification ?? ""} />
          </label>
          <div className="form-actions wide-field">
            <Button disabled={!canEditDraft} type="submit">Save request</Button>
          </div>
        </form>

        <div className="panel workflow-actions span-4">
          <div className="panel-heading">
            <h2>Next step</h2>
          </div>
          {request.status === "draft" ? <p>Add at least one item, then submit the request for approval.</p> : null}
          {request.status === "submitted" ? <p>Review the demand, add an optional decision comment, then approve or reject it.</p> : null}
          {request.status === "approved" ? <p>This request is approved and ready to become an RFQ.</p> : null}
          {request.status === "rejected" ? <p>This request was rejected. Duplicate or revise demand in a new draft if purchasing is still needed.</p> : null}
          {request.status === "cancelled" ? <p>This request has been cancelled and is no longer actionable.</p> : null}

          {request.status === "draft" ? (
            <Button
              disabled={!canSubmit}
              variant="secondary"
              onClick={() => void mutate(() => api.submitProcurementRequest(tenant!.token, tenant!.tenantId, request.id))}
            >
              {items.length === 0 ? "Add items before submit" : "Submit for approval"}
            </Button>
          ) : null}

          {canDecide ? (
            <>
              <input
                value={decisionComment}
                onChange={(event) => setDecisionComment(event.target.value)}
                placeholder="Decision comment"
              />
              <Button variant="secondary" onClick={() => void mutate(() => api.approveProcurementRequest(tenant!.token, tenant!.tenantId, request.id, decisionComment || undefined))}>
                Approve request
              </Button>
              <Button variant="danger" onClick={() => void mutate(() => api.rejectProcurementRequest(tenant!.token, tenant!.tenantId, request.id, decisionComment || undefined))}>
                Reject request
              </Button>
            </>
          ) : null}

          {request.status === "approved" && canManageProcurement(activeRole) ? <Link viewTransition className="button button-primary link-button" to="/app/rfqs/new">Create RFQ</Link> : null}
          {canCancel ? (
            <Button variant="danger" onClick={() => void mutate(() => api.cancelProcurementRequest(tenant!.token, tenant!.tenantId, request.id))}>
              Cancel request
            </Button>
          ) : null}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Request items</h2>
          <span>{items.length} lines</span>
        </div>
        <DataTable
          label="Request items"
          rows={items}
          getRowKey={(row) => row.id}
          emptyLabel="No items have been added."
          columns={[
            { key: "line", header: "Line", render: (row) => row.line_number },
            { key: "name", header: "Item", render: (row) => row.item_name },
            { key: "qty", header: "Quantity", render: (row) => `${row.quantity} ${row.unit}` },
            { key: "price", header: "Unit estimate", render: (row) => row.estimated_unit_price ?? "Not set" },
            { key: "date", header: "Needed by", render: (row) => row.needed_by_date ?? "Not set" },
            {
              key: "edit",
              header: "Edit",
              render: (row) => (
                <form className="inline-edit request-item-edit" onSubmit={(event) => void updateItem(event, row.id)}>
                  <input name="item_name" defaultValue={row.item_name} aria-label="Item name" />
                  <input name="quantity" defaultValue={row.quantity} aria-label="Quantity" />
                  <input name="unit" defaultValue={row.unit} aria-label="Unit" />
                  <input name="estimated_unit_price" defaultValue={row.estimated_unit_price ?? ""} aria-label="Estimated unit price" />
                  <input name="needed_by_date" type="date" defaultValue={row.needed_by_date ?? ""} aria-label="Needed by" />
                  <button disabled={!canEditDraft} type="submit">Save</button>
                  <button disabled={!canEditDraft} type="button" onClick={() => void deleteItem(row.id)}>Delete</button>
                </form>
              ),
            },
          ]}
        />
      </section>

      {canEditDraft ? <form className="panel form-grid" onSubmit={handleCreateItem}>
        <div className="panel-heading wide-field">
          <h2>Add item</h2>
        </div>
        <label>
          <span>Item name</span>
          <input name="item_name" required />
        </label>
        <label>
          <span>Quantity</span>
          <input name="quantity" required />
        </label>
        <label>
          <span>Unit</span>
          <input name="unit" required />
        </label>
        <label>
          <span>Estimated unit price</span>
          <input name="estimated_unit_price" />
        </label>
        <label>
          <span>Needed by</span>
          <input name="needed_by_date" type="date" />
        </label>
        <label className="wide-field">
          <span>Description</span>
          <input name="description" />
        </label>
        <div className="form-actions wide-field">
          <Button type="submit">Add item</Button>
        </div>
      </form> : null}

      <ActivityTimeline entityType="procurement_request" entityId={request.id} title="Request activity" />
    </>
  );
}
